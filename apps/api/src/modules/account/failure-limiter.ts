/**
 * Limiteur d'échecs en mémoire (par clé), pour les routes qui vérifient un mot de passe sans être
 * celle de la connexion. Comme les autres limiteurs de l'API : propre au processus, remis à zéro au
 * redémarrage. Seuls les échecs comptent ; un succès efface le compteur de la clé.
 */
export class FailureLimiter {
  private readonly entries = new Map<string, { count: number; resetAt: number }>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Vrai si la clé a atteint le seuil d'échecs dans la fenêtre en cours. */
  isBlocked(key: string): boolean {
    const entry = this.entries.get(key);
    if (!entry) return false;
    if (entry.resetAt <= this.now()) {
      this.entries.delete(key);
      return false;
    }
    return entry.count >= this.limit;
  }

  recordFailure(key: string): void {
    const now = this.now();
    const entry = this.entries.get(key);
    if (!entry || entry.resetAt <= now) {
      this.entries.set(key, { count: 1, resetAt: now + this.windowMs });
      return;
    }
    entry.count += 1;
  }

  reset(key: string): void {
    this.entries.delete(key);
  }
}
