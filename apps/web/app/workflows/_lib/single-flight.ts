/**
 * Verrou SYNCHRONE à un seul appel en cours : tant que la tâche précédente n'est pas terminée, un nouvel appel
 * ne lance rien et reçoit la même promesse. Un état React ne suffit pas (il n'est visible qu'au rendu suivant).
 */
export function createSingleFlight<T>(): (task: () => Promise<T>) => Promise<T> {
  let pending: Promise<T> | null = null;
  return (task) => {
    if (pending) return pending;
    const current = task().finally(() => {
      pending = null;
    });
    pending = current;
    return current;
  };
}

/**
 * Un seul enregistrement à la fois ; une demande reçue pendant l'appel le fait rejouer à sa fin, seulement s'il a
 * réussi et si `changed()` dit que la saisie diffère encore de ce qui vient d'être enregistré.
 */
export function createRerunFlight(): (task: () => Promise<boolean>, changed: () => boolean) => Promise<boolean> {
  const flight = createSingleFlight<boolean>();
  let running = false;
  let again = false;
  return (task, changed) => {
    if (running) again = true;
    return flight(async () => {
      running = true;
      try {
        let ok: boolean;
        do {
          again = false;
          ok = await task();
        } while (ok && again && changed());
        return ok;
      } finally {
        running = false;
      }
    });
  };
}
