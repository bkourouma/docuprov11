import { WF_TRIGGER_MAX_CONSECUTIVE_FAILURES } from '../domain/contracts';

/** Nombre maximal d'entrées conservées (évite toute fuite mémoire si de nombreux déclencheurs échouent). */
export const WF_TRIGGER_TRACKER_MAX_ENTRIES = 10_000;

interface Entry {
  count: number;
  updatedAtMs: number;
  lastReason: string;
  touchedAt: number;
}

/** Clé d'une entrée : le déclencheur n'est jamais identifié par son seul numéro (cloisonnement par tenant). */
const keyOf = (tenantId: number, triggerId: number): string => `${tenantId}:${triggerId}`;

/**
 * Compteur d'échecs CONSÉCUTIFS par déclencheur, en mémoire (un processus), cloisonné par tenant : la clé est le
 * couple (tenantId, triggerId). Classe pure, sans dépendance.
 *
 * `observe` détecte qu'un humain a modifié ou réactivé le déclencheur (son `updated_at` a changé) : le compteur
 * repart alors de zéro, sinon un déclencheur réactivé serait désactivé de nouveau dès le premier échec.
 */
export class TriggerFailureTracker {
  private readonly entries = new Map<string, Entry>();

  constructor(private readonly maxFailures: number = WF_TRIGGER_MAX_CONSECUTIVE_FAILURES) {}

  /** Enregistre l'horodatage de mise à jour du déclencheur ; le compteur est remis à zéro s'il a changé. */
  observe(tenantId: number, triggerId: number, updatedAtMs: number): void {
    const key = keyOf(tenantId, triggerId);
    const entry = this.entries.get(key);
    if (!entry) return this.set(key, { count: 0, updatedAtMs, lastReason: '', touchedAt: Date.now() });
    if (entry.updatedAtMs !== updatedAtMs) {
      entry.count = 0;
      entry.lastReason = '';
      entry.updatedAtMs = updatedAtMs;
    }
    entry.touchedAt = Date.now();
  }

  /** Compte un échec ; renvoie le nombre d'échecs consécutifs. */
  fail(tenantId: number, triggerId: number, reason: string): number {
    const key = keyOf(tenantId, triggerId);
    const entry = this.entries.get(key) ?? { count: 0, updatedAtMs: 0, lastReason: '', touchedAt: 0 };
    entry.count += 1;
    entry.lastReason = reason;
    entry.touchedAt = Date.now();
    this.set(key, entry);
    return entry.count;
  }

  /** Un lancement a réussi : la série d'échecs est rompue. */
  success(tenantId: number, triggerId: number): void {
    const entry = this.entries.get(keyOf(tenantId, triggerId));
    if (entry) {
      entry.count = 0;
      entry.lastReason = '';
      entry.touchedAt = Date.now();
    }
  }

  /** Le seuil d'échecs consécutifs est atteint. */
  reached(tenantId: number, triggerId: number): boolean {
    return (this.entries.get(keyOf(tenantId, triggerId))?.count ?? 0) >= this.maxFailures;
  }

  count(tenantId: number, triggerId: number): number {
    return this.entries.get(keyOf(tenantId, triggerId))?.count ?? 0;
  }

  lastReason(tenantId: number, triggerId: number): string {
    return this.entries.get(keyOf(tenantId, triggerId))?.lastReason ?? '';
  }

  get size(): number {
    return this.entries.size;
  }

  private set(key: string, entry: Entry): void {
    // Réinsertion : la Map garde l'ordre d'insertion, les plus anciennes entrées sont donc en tête.
    this.entries.delete(key);
    this.entries.set(key, entry);
    if (this.entries.size > WF_TRIGGER_TRACKER_MAX_ENTRIES) {
      // Priorité d'éviction : les entrées sans échec en cours, puis les plus anciennes.
      let toDrop = this.entries.size - WF_TRIGGER_TRACKER_MAX_ENTRIES;
      for (const [id, e] of this.entries) {
        if (toDrop <= 0) break;
        if (e.count === 0 && id !== key) {
          this.entries.delete(id);
          toDrop -= 1;
        }
      }
      for (const id of this.entries.keys()) {
        if (toDrop <= 0) break;
        if (id !== key) {
          this.entries.delete(id);
          toDrop -= 1;
        }
      }
    }
  }
}
