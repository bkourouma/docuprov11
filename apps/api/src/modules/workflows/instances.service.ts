import { ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import type { WfInstanceDto } from '@archivage/types';
import type { AuthUser } from '../auth/auth.types';
import type {
  WfActorRef,
  WfHeldTimer,
  WfInstanceDetail,
  WfPrincipal,
  WfTransitionResult,
  WorkflowEngineApi,
} from './engine/engine.types';
import { WorkflowEventsPublisher } from './extension/workflow-events';
import { SubjectAccessRegistry } from './extension/subject-access';
import { PrincipalService } from './principal.service';
import { WF_ENGINE } from './workflows.tokens';
import type { LaunchInstanceBody, ListInstancesQuery } from './workflows.dto';
import { withEngineErrors } from './workflow-errors';

export interface LaunchResult {
  created: boolean;
  instance: WfInstanceDto;
}

type VisibleInstance = {
  detail: WfInstanceDetail;
  principal: WfPrincipal;
  isStarter: boolean;
  isAdminMenu: boolean;
};

/** Identifiants d'acteurs, de groupes et de rôles cités par le détail d'une instance (sans doublon). */
function citedActors(d: WfInstanceDetail): { userGroupIds: number[]; groupIds: number[]; roleIds: number[] } {
  const assigned = [...d.tasks, ...d.inboxItems];
  const distinct = (values: Array<number | null | undefined>) => [
    ...new Set(values.filter((v): v is number => typeof v === 'number')),
  ];
  return {
    userGroupIds: distinct([
      d.instance.startedBy,
      ...assigned.map((a) => a.assigneeUserGroupId),
      ...d.tasks.map((t) => t.completedBy),
      ...d.inboxItems.flatMap((i) => [i.claimedBy, i.resolvedBy]),
      ...d.events.flatMap((e) => [e.actorUserGroupId, e.validatedBy]),
    ]),
    groupIds: distinct(assigned.map((a) => a.assigneeGroupId)),
    roleIds: distinct(assigned.map((a) => a.assigneeRoleId)),
  };
}

/**
 * Instances de workflow : lancement, lecture, annulation / suspension / reprise.
 *
 * Droits (accès refusé par défaut) :
 *  - le lanceur est TOUJOURS l'utilisateur authentifié (jamais un autre) ;
 *  - lecture : lanceur, assigné d'une des tâches (utilisateur, groupe ou rôle) ou détenteur du menu
 *    ADMIN ; sinon 404 (l'existence n'est pas révélée) ;
 *  - annuler / suspendre / reprendre : lanceur ou détenteur du menu ADMIN ; un assigné qui peut lire
 *    mais n'est pas lanceur reçoit 403. Ce pouvoir ne donne AUCUN droit sur les tâches (boîte).
 */
@Injectable()
export class InstancesService {
  constructor(
    @Inject(WF_ENGINE) private readonly engine: WorkflowEngineApi,
    private readonly principals: PrincipalService,
    private readonly events: WorkflowEventsPublisher,
    private readonly subjects: SubjectAccessRegistry,
  ) {}

  async launch(user: AuthUser, body: LaunchInstanceBody): Promise<LaunchResult> {
    const principal = await this.principals.buildPrincipal(user);
    await this.subjects.assertAccess(
      { userGroupId: principal.userGroupId, userId: principal.userId },
      body.subjectType,
      body.subjectId,
    );
    const result = await withEngineErrors(() =>
      this.engine.startInstance({
        definitionId: body.definitionId,
        startedBy: principal.userGroupId,
        context: body.context,
        subjectType: body.subjectType ?? null,
        subjectId: body.subjectId ?? null,
        idempotencyKey: body.idempotencyKey ?? null,
      }),
    );
    // Rejeu d'une clé déjà utilisée : rien n'a été écrit, donc aucun événement à publier.
    if (result.created) await this.events.publish(result.events);
    return { created: result.created, instance: result.instance };
  }

  async list(user: AuthUser, query: ListInstancesQuery): Promise<{ items: WfInstanceDto[]; total: number }> {
    const principal = await this.principals.buildPrincipal(user);
    const seeAll = !query.mine && (await this.principals.hasAdminMenu(user));
    return withEngineErrors(() =>
      this.engine.listInstances({
        startedBy: seeAll ? undefined : principal.userGroupId,
        definitionId: query.definitionId,
        statuses: query.status === undefined ? undefined : [query.status],
        limit: query.limit,
        offset: query.offset,
      }),
    );
  }

  async detail(user: AuthUser, instanceId: string): Promise<WfInstanceDetail> {
    const { detail } = await this.loadVisible(user, instanceId);
    // Après le contrôle d'accès : seuls les identifiants cités par CETTE instance sont nommés.
    return { ...detail, labels: await this.principals.describeActors(citedActors(detail)) };
  }

  cancel(user: AuthUser, instanceId: string, reason?: string): Promise<WfTransitionResult> {
    return this.transition(user, instanceId, (actor) =>
      this.engine.cancelInstance({ instanceId, actor, reason }),
    );
  }

  suspend(user: AuthUser, instanceId: string, reason?: string): Promise<WfTransitionResult> {
    return this.transition(user, instanceId, (actor) =>
      this.engine.suspendInstance({ instanceId, actor, reason }),
    );
  }

  resume(user: AuthUser, instanceId: string): Promise<WfTransitionResult> {
    return this.transition(user, instanceId, (actor) => this.engine.resumeInstance({ instanceId, actor }));
  }

  async listHeldTimers(user: AuthUser, instanceId: string): Promise<{ items: WfHeldTimer[] }> {
    await this.assertAdminMenu(user);
    return { items: await withEngineErrors(() => this.engine.listHeldTimers(instanceId)) };
  }

  async releaseHeldTimer(user: AuthUser, instanceId: string, timerId: string): Promise<{ released: boolean }> {
    await this.assertAdminMenu(user);
    const principal = await this.principals.buildPrincipal(user);
    return withEngineErrors(() =>
      this.engine.releaseHeldTimer({
        instanceId,
        timerId,
        actor: { kind: 'user', userGroupId: principal.userGroupId },
      }),
    );
  }

  /** Vérifié AVANT toute lecture de l'instance : un refus ne dit rien de son existence. */
  private async assertAdminMenu(user: AuthUser): Promise<void> {
    if (!(await this.principals.hasAdminMenu(user))) {
      throw new ForbiddenException('Seul un administrateur des workflows peut valider une minuterie retenue.');
    }
  }

  private async transition(
    user: AuthUser,
    instanceId: string,
    run: (actor: WfActorRef) => Promise<WfTransitionResult>,
  ): Promise<WfTransitionResult> {
    const v = await this.loadVisible(user, instanceId);
    if (!v.isStarter && !v.isAdminMenu) {
      throw new ForbiddenException("Seul le lanceur ou un administrateur des workflows peut agir sur cette instance.");
    }
    const result = await withEngineErrors(() => run({ kind: 'user', userGroupId: v.principal.userGroupId }));
    await this.events.publish(result.events);
    return result;
  }

  /** Charge l'instance ou répond 404 si l'utilisateur n'a aucun droit de lecture dessus. */
  private async loadVisible(user: AuthUser, instanceId: string): Promise<VisibleInstance> {
    const principal = await this.principals.buildPrincipal(user);
    const detail = await withEngineErrors(() => this.engine.getInstanceDetail(instanceId));
    if (!detail) throw new NotFoundException('Instance introuvable.');

    const isStarter = detail.instance.startedBy === principal.userGroupId;
    const isAssignee = detail.tasks.some(
      (t) =>
        t.assigneeUserGroupId === principal.userGroupId ||
        (t.assigneeGroupId != null && principal.groupIds.includes(t.assigneeGroupId)) ||
        (t.assigneeRoleId != null && t.assigneeRoleId === principal.roleId),
    );
    const isAdminMenu = await this.principals.hasAdminMenu(user);
    if (!isStarter && !isAssignee && !isAdminMenu) {
      throw new NotFoundException('Instance introuvable.');
    }
    return { detail, principal, isStarter, isAdminMenu };
  }
}
