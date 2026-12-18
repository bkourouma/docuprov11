import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

export interface NavigationEntry {
  userGroupId?: number | null;
  activity?: string;
  url?: string;
  menuId?: number;
  actorFullName?: string;
  actorRole?: string;
  actorService?: string;
  ipAddress?: string;
  machineName?: string;
}

export interface DataChangeEntry {
  userGroupId?: number | null;
  /**
   * Nom de l'acteur FIGE a l'ecriture. `userGroupId` est nullable et le compte peut changer de
   * groupe (ou disparaitre) : sans cette copie, le journal perd son auteur.
   */
  actorFullName?: string | null;
  auditActionId?: number | null;
  objectRef?: string;
  oldValue?: string;
  newValue?: string;
}

/** Acteur d'un événement d'audit : l'appartenance qui agit (FR-063), ou personne pour un traitement automatique. */
export interface AuditActor {
  userGroupId?: number | null;
  fullName?: string | null;
  username?: string | null;
}

/** Writes the two audit journals (FR-033/FR-035). */
@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async navigation(entry: NavigationEntry): Promise<void> {
    await this.prisma.navigationAudit.create({ data: entry });
  }

  async dataChange(entry: DataChangeEntry): Promise<void> {
    await this.prisma.dataChangeAudit.create({ data: entry });
  }

  /**
   * Inscrit un événement de gestion des collaborateurs dans le journal du tenant courant (FR-063) :
   * `objectRef` désigne l'objet (`app_user:12`, `tenant_invitation:3`), `newValue` la nature du
   * changement. Ne reçoit jamais de secret (mot de passe, jeton, empreinte). Un échec d'écriture du
   * journal ne doit pas défaire l'action : il est avalé par l'appelant s'il le décide.
   */
  async record(
    actor: AuditActor | null | undefined,
    event: { objectRef: string; newValue: string; oldValue?: string },
  ): Promise<void> {
    await this.dataChange({
      userGroupId: actor?.userGroupId ?? null,
      actorFullName: actor?.fullName?.trim() || actor?.username || null,
      objectRef: event.objectRef,
      newValue: event.newValue,
      ...(event.oldValue !== undefined ? { oldValue: event.oldValue } : {}),
    });
  }
}
