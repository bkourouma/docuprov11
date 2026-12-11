// Modèles de messages : texte français avec des variables {nom}, rendu en UNE passe.
// Le modèle reste disponible à côté du message pour que l'API puisse le traduire.

export type MessageVars = Record<string, string | number>;

/**
 * Remplace les `{nom}` d'un modèle en une seule passe : un nom inconnu est laissé tel quel, et une
 * valeur contenant `{x}` n'est jamais ré-interprétée.
 */
export function fillTemplate(template: string, vars?: MessageVars): string {
  if (!vars) return template;
  return template.replace(/\{([A-Za-z0-9_]+)\}/g, (whole, name: string) =>
    Object.hasOwn(vars, name) ? String(vars[name]) : whole,
  );
}
