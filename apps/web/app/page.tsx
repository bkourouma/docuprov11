'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Spin } from 'antd';
import { LoadFailure } from './components/LoadFailure';
import { firstAllowedPath } from './home-route';
import { useT } from './i18n/LocaleProvider';
import { getMe } from './lib/auth';
import { readSessionToken } from './lib/session';
import { isPlatformToken } from './lib/token-claims';

/** Racine de l'application : mène au premier écran autorisé du compte, sinon au profil. */
export default function HomePage() {
  const { t } = useT();
  const router = useRouter();
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    // Session d'exploitant : pas d'identité de tenant, la coque mène à la console.
    if (isPlatformToken(readSessionToken())) return;
    setFailed(false);
    try {
      router.replace(firstAllowedPath(await getMe()));
    } catch {
      setFailed(true);
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  if (failed) return <LoadFailure onRetry={load} />;
  return (
    <div role="status" style={{ display: 'grid', placeItems: 'center', minHeight: 240 }}>
      <Spin aria-hidden />
      <span className="da-sr-only">{t('Chargement…')}</span>
    </div>
  );
}
