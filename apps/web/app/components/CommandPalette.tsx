'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Modal, Input, Typography } from 'antd';
import { getNav } from './nav';
import {
  filterCommands,
  localizeKeywords,
  resultCountLabel,
  type SearchableCommand,
} from './command-search';
import { useT } from '../i18n/LocaleProvider';
import type { TFunction } from '../i18n/types';
import { icons } from '../theme/icons';
import { colors, radii } from '../theme/tokens';

interface Command extends SearchableCommand {
  key: string;
  label: string;
  section: string;
  icon: keyof typeof icons;
  keywords: string[];
  /** Permissions alternatives ouvrant la même entrée (cf. `NavItem.altKeys`). */
  altKeys?: string[];
  /** Action sans route (déconnexion, assistant) : exécutée à la place de la navigation. */
  run?: () => void;
}

/** Commande d'action : libellé et mots-clés dans la langue de `t`, libellé français cherchable aussi. */
function action(
  t: TFunction,
  a: {
    key: string;
    label: string;
    section: string;
    icon: keyof typeof icons;
    keywords: string[];
    always?: boolean;
    run?: () => void;
  },
): Command {
  return {
    ...a,
    label: t(a.label),
    section: t(a.section),
    keywords: localizeKeywords(t, a.keywords, a.label),
  };
}

/** Commandes de navigation : un écran du menu = une commande (libellé, mots-clés, droits du menu). */
function navCommands(t: TFunction): Command[] {
  return getNav(t).flatMap((s) =>
    s.items.map((i) => ({
      key: i.key,
      label: i.label,
      section: s.label,
      icon: i.icon,
      keywords: [i.label.toLowerCase(), ...(i.keywords ?? [])],
      altKeys: i.altKeys,
    })),
  );
}

/** Actions clés (mêmes routes, mais formulées en verbe d'action pour la palette). */
function actionCommands(t: TFunction): Command[] {
  return [
    action(t, {
      key: '/acquisition',
      label: 'Démarrer un nouveau lot',
      section: 'Actions',
      icon: 'add',
      keywords: ['nouveau', 'lot', 'acquisition'],
    }),
    action(t, {
      key: '/intercalaires',
      label: 'Générer des intercalaires',
      section: 'Actions',
      icon: 'qr',
      keywords: ['générer', 'qr', 'imprimer'],
    }),
    action(t, {
      key: '/search',
      label: 'Rechercher des documents',
      section: 'Actions',
      icon: 'search',
      keywords: ['chercher', 'recherche'],
    }),
  ];
}

/** « Mon profil » : même route et même libellé que le menu utilisateur, ouvert à tous. */
function profileCommand(t: TFunction): Command {
  return action(t, {
    key: '/profil',
    label: 'Mon profil',
    section: 'Compte',
    icon: 'users',
    keywords: ['profil', 'compte', 'mot de passe', 'utilisateur'],
    always: true,
  });
}

/** Couleurs de la palette : variables AntD, repli sur les jetons du thème clair. */
const C = {
  rule: `var(--ant-color-border-secondary, ${colors.borderSecondary})`,
  activeBg: `var(--ant-color-primary-bg, ${colors.primarySoft})`,
  activeText: `var(--ant-color-primary, ${colors.primary})`,
  text: `var(--ant-color-text, ${colors.text})`,
};

/**
 * Palette de commandes (⌘K / Ctrl+K) : navigation rapide + actions clés.
 * Composant contrôlé : l'AppShell gère l'état d'ouverture et le raccourci global.
 *
 * Accessibilité : le champ est un combobox qui pilote une listbox ; les options ne prennent
 * jamais le focus (flèches depuis le champ, Entrée ouvre, Échap ferme) et l'option active est
 * désignée par `aria-activedescendant`. Le nombre de résultats est annoncé (`role="status"`).
 */
export function CommandPalette({
  open,
  onClose,
  allowedKeys = null,
  onLogout,
  onOpenAssistant,
}: {
  open: boolean;
  onClose: () => void;
  /** Clés de menu autorisées (null = pas de filtrage). L'accueil reste toujours accessible. */
  allowedKeys?: string[] | null;
  /** Déconnexion ; la commande « Déconnexion » n'apparaît que si elle est fournie. */
  onLogout?: () => void;
  /** Ouvre l'assistant ; fourni seulement si l'utilisateur y a droit (sinon pas de commande). */
  onOpenAssistant?: () => void;
}) {
  const router = useRouter();
  const tr = useT();
  const { t } = tr;
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<React.ComponentRef<typeof Input>>(null);
  const listId = useId();
  const optionId = (i: number) => `${listId}-option-${i}`;

  const catalog = useMemo<Command[]>(() => {
    const account: Command[] = [profileCommand(t)];
    if (onOpenAssistant) {
      account.push(
        action(t, {
          key: 'action:assistant',
          label: 'Ouvrir l’assistant',
          section: 'Compte',
          icon: 'sparkle',
          keywords: ['assistant', 'ia', 'aide', 'question'],
          always: true,
          run: onOpenAssistant,
        }),
      );
    }
    if (onLogout) {
      account.push(
        action(t, {
          key: 'action:logout',
          label: 'Déconnexion',
          section: 'Compte',
          icon: 'logout',
          keywords: ['déconnecter', 'quitter', 'sortir', 'session'],
          always: true,
          run: onLogout,
        }),
      );
    }
    return [...actionCommands(t), ...navCommands(t), ...account];
  }, [t, onLogout, onOpenAssistant]);

  const results = useMemo(
    () => filterCommands(catalog, q, allowedKeys),
    [catalog, q, allowedKeys],
  );

  // Focus du champ à l'ouverture. Le délai reste nécessaire : avec `destroyOnHidden`, le champ
  // n'existe pas encore au rendu qui ouvre la modale, et AntD l'insère dans un portail attaché
  // après coup (un `autoFocus` viserait un nœud encore détaché). Le focus ne doit pas non plus
  // précéder l'effet où la modale mémorise l'élément à refocaliser à la fermeture.
  // `afterOpenChange` (fin de l'animation d'ouverture) rattrape le cas où le délai aurait expiré
  // avant l'insertion du champ ; seul, il ferait perdre la frappe des ~300 ms d'animation.
  useEffect(() => {
    if (!open) return;
    setQ('');
    setActive(0);
    const timer = setTimeout(() => inputRef.current?.focus(), 60);
    return () => clearTimeout(timer);
  }, [open]);

  const focusInputAfterOpen = (opened: boolean) => {
    const input = inputRef.current?.input;
    if (opened && input && document.activeElement !== input) input.focus();
  };

  useEffect(() => setActive(0), [q]);

  // Suivi clavier : l'option active reste visible quand la sélection descend
  // au-delà de la zone visible de la liste (a11y, PRD relook §6.9).
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current
      ?.querySelector('[role="option"][aria-selected="true"]')
      ?.scrollIntoView({ block: 'nearest' });
  }, [active, results]);

  const choose = (cmd?: Command) => {
    const target = cmd ?? results[Math.min(active, results.length - 1)];
    if (!target) return;
    onClose();
    if (target.run) target.run();
    else router.push(target.key);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      choose();
    }
  };

  const hasResults = results.length > 0;
  const activeIndex = Math.min(active, results.length - 1);

  return (
    <Modal
      open={open}
      onCancel={onClose}
      afterOpenChange={focusInputAfterOpen}
      footer={null}
      closable={false}
      width={560}
      style={{ top: 96 }}
      styles={{ body: { padding: 0 }, content: { padding: 0, overflow: 'hidden' } }}
      destroyOnHidden
    >
      <div
        style={{
          padding: 12,
          borderBottom: `1px solid ${C.rule}`,
        }}
      >
        <Input
          ref={inputRef}
          variant="borderless"
          placeholder={t('Rechercher une page ou une action…')}
          role="combobox"
          aria-label={t('Rechercher un écran ou une action')}
          aria-autocomplete="list"
          aria-expanded={hasResults}
          aria-controls={listId}
          aria-activedescendant={hasResults ? optionId(activeIndex) : undefined}
          autoComplete="off"
          spellCheck={false}
          prefix={(() => {
            const S = icons['search'];
            return (
              <S
                size={18}
                strokeWidth={1.75}
                aria-hidden
                style={{ color: 'var(--ant-color-text-tertiary)' }}
              />
            );
          })()}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={onKeyDown}
        />
      </div>
      <div
        ref={listRef}
        id={listId}
        style={{ maxHeight: 360, overflow: 'auto', padding: hasResults ? 6 : 0 }}
        role="listbox"
        aria-label={t('Commandes')}
      >
        {results.map((cmd, i) => {
          const Glyph = icons[cmd.icon];
          const isActive = i === activeIndex;
          return (
            <div
              key={`${cmd.section}-${cmd.key}-${cmd.label}`}
              id={optionId(i)}
              role="option"
              aria-selected={isActive}
              // Les options ne prennent pas le focus : il reste dans le champ.
              onMouseDown={(e) => e.preventDefault()}
              onMouseMove={() => {
                if (!isActive) setActive(i);
              }}
              onClick={() => choose(cmd)}
              style={{
                width: '100%',
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                padding: '10px 12px',
                borderRadius: radii.field,
                cursor: 'pointer',
                textAlign: 'start',
                background: isActive ? C.activeBg : 'transparent',
                color: isActive ? C.activeText : C.text,
              }}
            >
              <Glyph size={18} strokeWidth={1.75} aria-hidden />
              <span style={{ flex: 1 }}>{cmd.label}</span>
              <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                {cmd.section}
              </Typography.Text>
            </div>
          );
        })}
      </div>
      {/* Décompte annoncé aux lecteurs d'écran ; visible seulement quand rien ne répond. */}
      <div
        role="status"
        aria-live="polite"
        className={hasResults ? 'da-sr-only' : undefined}
        style={hasResults ? undefined : { padding: '28px 16px', textAlign: 'center' }}
      >
        {hasResults ? (
          resultCountLabel(results.length, tr)
        ) : (
          <Typography.Text type="secondary">
            {q.trim() ? t('Aucune commande pour « {q} »', { q }) : resultCountLabel(0, tr)}
          </Typography.Text>
        )}
      </div>
      <div
        style={{
          padding: '8px 14px',
          borderTop: `1px solid ${C.rule}`,
          display: 'flex',
          gap: 16,
          fontSize: 12,
          color: 'var(--ant-color-text-tertiary)',
        }}
      >
        <span>↑↓ {t('naviguer')}</span>
        <span>↵ {t('ouvrir')}</span>
        <span>{t('Échap fermer')}</span>
      </div>
    </Modal>
  );
}
