'use client';

import type { ReactNode } from 'react';
import { PlatformShell } from './_components/PlatformShell';

/** Coque de la console exploitant (en-tête, navigation, langue, déconnexion, garde d'accès). */
export default function PlatformLayout({ children }: { children: ReactNode }) {
  return <PlatformShell>{children}</PlatformShell>;
}
