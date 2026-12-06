/**
 * Lien d'évitement : premier élément atteignable au clavier, il n'apparaît qu'au focus et
 * mène au contenu de l'écran (`id="contenu"`, posé par AuthShell).
 */
export function SkipLink() {
  return (
    <a href="#contenu" className="da-skip-link">
      Aller au contenu
    </a>
  );
}
