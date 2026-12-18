'use client';

import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { useRouter } from 'next/navigation';
import { Badge, Button, Dropdown, List, Spin, Tooltip, Typography } from 'antd';
import { icons } from '../theme/icons';
import { colors, radii, shadows } from '../theme/tokens';
import { EmptyState } from './EmptyState';
import { notificationIcon, notificationText } from './notification-display';
import { LoadFailure } from './LoadFailure';
import { useNotify } from './feedback';
import { useT } from '../i18n/LocaleProvider';
import type { TnFunction, TFunction } from '../i18n/types';
import {
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  unreadNotificationCount,
  type NotificationRow,
} from '../lib/courriers';

/** Intervalle de rafraîchissement du badge — comptage par POLLING (pas de websocket, cf. décision v1). */
const POLL_MS = 60_000;

/**
 * Description de la cloche pour les lecteurs d'écran (« 3 non lues ») : le badge seul n'est pas
 * annoncé. Elle complète le nom « Notifications » sans le changer (les tests de bout en bout
 * cherchent le bouton par ce nom exact) ; lu « Notifications, bouton, 3 non lues ».
 */
function unreadDescription(unread: number, t: TFunction, tn: TnFunction): string {
  if (unread <= 0) return t('Aucune non lue');
  return tn(unread, '{count} non lue', '{count} non lues');
}

/**
 * Cloche de notifications : badge « non lues » rafraîchi par polling + inbox déroulante.
 * Chaque acteur ne voit que ses propres notifications (le back filtre sur son user_group).
 *
 * Un échec de lecture de la liste se dit comme tel (jamais « Aucune notification ») ; marquer
 * lu ne change l'état affiché qu'une fois l'appel abouti, et un échec est dit en français.
 */
export function NotificationsBell() {
  const router = useRouter();
  const { t, tn, format, dir } = useT();
  const notify = useNotify();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<NotificationRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [markingAll, setMarkingAll] = useState(false);
  /** Notifications dont le marquage est en cours : évite deux appels pour un double clic. */
  const marking = useRef(new Set<number>());
  const descriptionId = useId();

  const refreshCount = useCallback(async () => {
    // Sondage du badge en arrière-plan : un échec garde le dernier compte connu, sans message
    // toutes les minutes ; la liste, elle, dit son échec à l'ouverture.
    const res = await unreadNotificationCount().catch(() => null);
    if (res) setUnread(res.count);
  }, []);

  useEffect(() => {
    void refreshCount();
    const id = setInterval(() => void refreshCount(), POLL_MS);
    return () => clearInterval(id);
  }, [refreshCount]);

  const loadList = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listNotifications({ page: 1, pageSize: 10 });
      setRows(res.rows);
      setUnread(res.unread);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) void loadList();
  };

  const readOne = async (n: NotificationRow) => {
    if (n.isRead || marking.current.has(n.notificationId)) return;
    marking.current.add(n.notificationId);
    try {
      await markNotificationRead(n.notificationId);
      setRows((rs) =>
        rs.map((r) => (r.notificationId === n.notificationId ? { ...r, isRead: true } : r)),
      );
      setUnread((u) => Math.max(0, u - 1));
    } catch (e) {
      notify.error(e, t('La notification n’a pas pu être marquée comme lue.'));
    } finally {
      marking.current.delete(n.notificationId);
    }
  };

  /** Destination d'une notification : seul un document de l'éditeur en a une (les autres : comportement inchangé). */
  const destinationOf = (n: NotificationRow): string | null =>
    n.targetType === 'document' && n.targetId != null ? `/editeur/${n.targetId}` : null;

  const openNotification = (n: NotificationRow, href: string) => {
    setOpen(false);
    void readOne(n);
    router.push(href);
  };

  const readAll = async () => {
    if (markingAll) return;
    setMarkingAll(true);
    try {
      await markAllNotificationsRead();
      setRows((rs) => rs.map((r) => ({ ...r, isRead: true })));
      setUnread(0);
    } catch (e) {
      notify.error(e, t('Les notifications n’ont pas pu être marquées comme lues.'));
    } finally {
      setMarkingAll(false);
    }
  };

  const panel = (
    <div
      style={{
        width: 360,
        // Laisse le panneau rétrécir dans le conteneur ramené à la fenêtre sur mobile.
        maxWidth: '100%',
        background: `var(--ant-color-bg-elevated, ${colors.bgElevated})`,
        borderRadius: radii.card,
        border: `1px solid var(--ant-color-border-secondary, ${colors.borderSecondary})`,
        // Surface flottante : seule ombre admise par le Registre (popover).
        boxShadow: `var(--da-shadow-popover, ${shadows.popover})`,
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '10px 12px',
          borderBottom: '1px solid var(--ant-color-border-secondary)',
        }}
      >
        <Typography.Text strong>{t('Notifications')}</Typography.Text>
        <Button
          type="link"
          size="small"
          disabled={unread === 0}
          loading={markingAll}
          onClick={() => void readAll()}
        >
          {t('Tout marquer lu')}
        </Button>
      </div>
      {loading ? (
        <div role="status" style={{ display: 'grid', placeItems: 'center', padding: 32 }}>
          <Spin size="small" />
          <span className="da-sr-only">{t('Chargement…')}</span>
        </div>
      ) : failed ? (
        <LoadFailure
          compact
          title={t('Les notifications n’ont pas pu être chargées')}
          onRetry={loadList}
        />
      ) : rows.length === 0 ? (
        <EmptyState compact icon="notifications" title={t('Aucune notification')} />
      ) : (
        <List
          size="small"
          style={{ maxHeight: 380, overflow: 'auto' }}
          dataSource={rows}
          renderItem={(n) => {
            const href = destinationOf(n);
            const activate = () => (href ? openNotification(n, href) : void readOne(n));
            // Une notification agit si elle mène à un écran (lien) ou si elle est encore non
            // lue (bouton « marquer lue ») : elle est alors atteignable et activable au clavier.
            const interactive = href != null || !n.isRead;
            const onKeyDown = (e: KeyboardEvent) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                activate();
              }
            };
            const text = notificationText(n, t);
            const iconName = notificationIcon(n.targetType);
            const KindIcon = iconName ? icons[iconName] : null;
            const a11y = href
              ? { role: 'link', tabIndex: 0, onKeyDown, 'aria-label': text }
              : interactive
                ? {
                    role: 'button',
                    tabIndex: 0,
                    onKeyDown,
                    'aria-label': t('{message} — marquer comme lue', { message: text }),
                  }
                : {};
            return (
              <List.Item
                onClick={activate}
                {...a11y}
                style={{
                  cursor: interactive ? 'pointer' : 'default',
                  padding: '10px 12px',
                  background: n.isRead
                    ? undefined
                    : `var(--ant-color-primary-bg, ${colors.primarySoft})`,
                }}
              >
                <List.Item.Meta
                  title={
                    <Typography.Text style={{ fontWeight: n.isRead ? 400 : 600, fontSize: 13 }}>
                      {KindIcon && <KindIcon size={14} aria-hidden style={{ marginInlineEnd: 6, verticalAlign: '-2px' }} />}
                      {text}
                    </Typography.Text>
                  }
                  description={
                    <Typography.Text type="secondary" style={{ fontSize: 12 }}>
                      {format.dateTime(n.createdAt)}
                    </Typography.Text>
                  }
                />
              </List.Item>
            );
          }}
        />
      )}
    </div>
  );

  return (
    <>
      <Dropdown
        open={open}
        onOpenChange={onOpenChange}
        trigger={['click']}
        placement={dir === 'rtl' ? 'bottomLeft' : 'bottomRight'}
        // Sous 768 px, le panneau est ramené à la largeur de l'écran par `globals.css` : aligné
        // sur la cloche (bord droit à 288 px sur un 360), ses 360 px partaient sinon 56 px hors
        // de l'écran À GAUCHE — `autoAdjustOverflow` d'AntD bascule le placement mais ne traite
        // pas le cas « plus large que la fenêtre ». Le débordement d'un popup ne fait pas défiler
        // la page : il coupe le contenu en silence.
        rootClassName="da-notif-dropdown"
        popupRender={() => panel}
      >
        {/* Panneau ouvert : l'infobulle se retire, elle recouvrirait « Tout marquer lu ». */}
        <Tooltip title={t('Notifications')} open={open ? false : undefined}>
          <Badge count={unread} size="small" offset={[-2, 2]}>
            <Button
              type="text"
              aria-label={t('Notifications')}
              aria-describedby={descriptionId}
              aria-expanded={open}
              icon={<icons.notifications size={19} strokeWidth={1.75} />}
            />
          </Badge>
        </Tooltip>
      </Dropdown>
      {/* `hidden` : hors rendu et hors flux de la barre, mais toujours lu via aria-describedby. */}
      <span id={descriptionId} hidden>
        {unreadDescription(unread, t, tn)}
      </span>
    </>
  );
}
