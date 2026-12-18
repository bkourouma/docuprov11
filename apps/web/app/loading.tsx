import { DetailSkeleton } from './components/skeletons';

/** Attente d'un écran pendant le chargement de sa route : squelette, jamais un écran blanc. */
export default function Loading() {
  return <DetailSkeleton />;
}
