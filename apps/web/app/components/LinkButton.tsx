'use client';

import type { MouseEvent } from 'react';
import { Button, type ButtonProps } from 'antd';
import { useRouter } from 'next/navigation';
import { isInternalPath, shouldNavigateClientSide } from './link-button-logic';

export type LinkButtonProps = Omit<ButtonProps, 'href' | 'htmlType'> & {
  /** Destination. Un chemin interne (« /route ») navigue côté client ; le reste suit le navigateur. */
  href: string;
  /** `router.replace` au lieu de `router.push` (pas d'entrée d'historique en plus). */
  replace?: boolean;
  /** Ouverture dans un autre onglet : le navigateur fait seul la navigation. */
  target?: string;
  /** Téléchargement : le navigateur fait seul la navigation. */
  download?: boolean | string;
  /** Précharge la page au survol et au focus (chemins internes). Défaut : `true`. */
  prefetch?: boolean;
};

/**
 * Bouton de navigation : UN seul arrêt de tabulation (un `<a>` au style du bouton d'Ant), avec
 * navigation côté client Next sur un chemin interne. Le `Button href` d'Ant seul fait un
 * rechargement complet de la page ; `<Link><Button/></Link>` donne deux éléments focalisables.
 *
 * - Clic simple sur « /route » : `router.push` (ou `replace`), sans rechargement.
 * - Ctrl, Cmd, Maj, Alt, clic du milieu, `target="_blank"`, `download`, lien externe : le
 *   navigateur fait son travail (nouvel onglet, etc.).
 * - `disabled` et `loading` : pas de navigation. `onClick` est appelé d'abord ; un
 *   `preventDefault` de sa part annule la navigation.
 *
 * @example
 * <LinkButton type="primary" href="/courriers/enregistrement">Enregistrer un courrier</LinkButton>
 */
export function LinkButton({
  href,
  replace = false,
  prefetch = true,
  target,
  download,
  onClick,
  onMouseEnter,
  onFocus,
  disabled,
  loading,
  ...rest
}: LinkButtonProps) {
  const router = useRouter();
  const internal = isInternalPath(href);

  const warm = () => {
    if (prefetch && internal && !disabled) router.prefetch(href);
  };

  const handleClick = (e: MouseEvent<HTMLElement>) => {
    onClick?.(e);
    if (disabled || loading) {
      // Un `<a>` n'a pas d'état désactivé natif : on empêche aussi la navigation du navigateur.
      e.preventDefault();
      return;
    }
    const nav = shouldNavigateClientSide({
      href,
      button: e.button,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      shiftKey: e.shiftKey,
      altKey: e.altKey,
      defaultPrevented: e.defaultPrevented,
      target,
      download,
      disabled,
      loading: !!loading,
    });
    if (!nav) return;
    e.preventDefault();
    if (replace) router.replace(href);
    else router.push(href);
  };

  return (
    <Button
      {...rest}
      href={href}
      target={target}
      // `download` est un attribut d'ancre : Ant le transmet à l'élément rendu.
      {...(download !== undefined ? { download } : {})}
      disabled={disabled}
      loading={loading}
      onClick={handleClick}
      onMouseEnter={(e) => {
        warm();
        onMouseEnter?.(e);
      }}
      onFocus={(e) => {
        warm();
        onFocus?.(e);
      }}
    />
  );
}
