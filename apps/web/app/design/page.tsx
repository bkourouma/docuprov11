'use client';

/**
 * Galerie du design system « Registre ».
 * Route /design — SURFACE DE VÉRIFICATION du relook (PRD relook.md §9.2) :
 * elle expose la grille de rondeur §4.2, les 6 signatures §4.5, les badges AA,
 * les deux densités de tables et l'échelle d'espacement. Chaque valeur affichée
 * vient de theme/tokens.ts ou des variables CSS — aucune couleur en dur.
 */
import { useState } from 'react';
import {
  Avatar,
  Button,
  Card,
  Col,
  DatePicker,
  Dropdown,
  Form,
  Input,
  Modal,
  Popover,
  Row,
  Select,
  Space,
  Table,
  Tooltip,
  Typography,
} from 'antd';
import { PageHeader } from '../components/PageHeader';
import { StatTile } from '../components/StatTile';
import { StateMark } from '../components/StateMark';
import { StatusTile } from '../components/StatusTile';
import { useT } from '../i18n/LocaleProvider';
import type { TFunction } from '../i18n/types';
import { icons } from '../theme/icons';
import { colors, colorsDark, fontSize, radii } from '../theme/tokens';

const { Text, Title } = Typography;

/* ----------------------------------------------------------------------- */

function Swatch({ name, value, note }: { name: string; value: string; note?: string }) {
  return (
    <div style={{ width: 132 }}>
      <div
        style={{
          height: 56,
          borderRadius: radii.sm,
          background: value,
          border: '1px solid var(--ant-color-border-secondary)',
        }}
      />
      <div style={{ marginTop: 6 }}>
        <div style={{ fontSize: 12, fontWeight: 600 }}>{name}</div>
        <div className="da-mono" style={{ fontSize: 11, color: 'var(--ant-color-text-tertiary)' }}>
          {value}
        </div>
        {note && (
          <div style={{ fontSize: 11, color: 'var(--ant-color-text-tertiary)' }}>{note}</div>
        )}
      </div>
    </div>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <Card title={title} style={{ marginBottom: 24 }}>
      {hint && (
        <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
          {hint}
        </Text>
      )}
      {children}
    </Card>
  );
}

function RadiusSample({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, alignItems: 'flex-start' }}>
      {children}
      <Text type="secondary" style={{ fontSize: 12 }}>
        {label}
      </Text>
    </div>
  );
}

/* --- Données factices des tables de démonstration ----------------------- */

interface DemoRow {
  key: number;
  libelle: string;
  type: string;
  date: string;
}

/** Lignes de démonstration : textes traduits, dates écrites dans la langue courante. */
function demoRows(t: TFunction, formatDate: (v: Date) => string): DemoRow[] {
  return [
    { key: 1, libelle: t('Facture fournisseur 2026-0812'), type: t('Facture'), date: formatDate(new Date(2026, 6, 12)) },
    { key: 2, libelle: t('Marché public — avenant n°2'), type: t('Contrat'), date: formatDate(new Date(2026, 6, 3)) },
    { key: 3, libelle: t('Courrier préfecture — réponse'), type: t('Courrier'), date: formatDate(new Date(2026, 5, 28)) },
    { key: 4, libelle: t('PV du conseil du 15 juin'), type: t('Procès-verbal'), date: formatDate(new Date(2026, 5, 15)) },
  ];
}

function demoCols(t: TFunction) {
  return [
    { title: t('Libellé'), dataIndex: 'libelle' },
    { title: t('Type'), dataIndex: 'type' },
    { title: t('Enregistré le'), dataIndex: 'date' },
  ];
}

/* ----------------------------------------------------------------------- */

export default function DesignPage() {
  const { t, dir, format } = useT();
  const [modalOpen, setModalOpen] = useState(false);
  const CollapseGlyph = icons['collapse'];

  const semantics = [
    { name: t('Succès'), strong: colors.success, vivid: colors.successVivid },
    { name: t('Info'), strong: colors.info, vivid: colors.infoVivid },
    { name: t('Alerte'), strong: colors.warning, vivid: colors.warningVivid },
    { name: t('Danger'), strong: colors.danger, vivid: colors.dangerVivid },
  ];
  const rows = demoRows(t, (d) => format.date(d, { day: '2-digit', month: '2-digit', year: 'numeric' }));
  const cols = demoCols(t);
  // Marge numérotée : le double filet est du côté du texte, donc inversé en écriture de droite à gauche.
  const filet = dir === 'rtl' ? '' : '-';
  const [carteAvant = '', carteApres = ''] = t(
    '4 · Carte plate bordée : bordure fine, {emphasis} — la hiérarchie vient du fond de page, pas des ombres.',
  ).split('{emphasis}');

  return (
    <div>
      <PageHeader title={t('Design system Registre')} />

      {/* 1. Palette ------------------------------------------------------- */}
      <Section
        title={t('Palette (thème clair — les valeurs sombres sont dans colorsDark)')}
        hint={t("Règle d'or §4.1 : les sémantiques VIVES ne portent jamais de texte (pastilles, icônes, remplissages) ; tout texte d'état et tout fond de badge passe par les dérivés FORTS AA.")}
      >
        <Space size={16} wrap>
          <Swatch name="primary" value={colors.primary} />
          <Swatch name="menuActiveBg" value={colors.menuActiveBg} />
          <Swatch name="primarySoft" value={colors.primarySoft} />
          <Swatch name="bgLayout" value={colors.bgLayout} />
          <Swatch name="border" value={colors.border} />
          <Swatch name="borderControl" value={colors.borderControl} />
          <Swatch name="text" value={colors.text} />
          <Swatch name="textStrong" value={colors.textStrong} />
          <Swatch name="textSecondary" value={colors.textSecondary} />
        </Space>
        <Title level={5} style={{ marginTop: 20 }}>
          {t('Sémantiques : forte (texte + badge) vs vive (surface seule)')}
        </Title>
        <Space size={16} wrap>
          {semantics.map((s) => (
            <div key={s.name} style={{ display: 'flex', gap: 8 }}>
              <Swatch name={t('{name} — forte', { name: s.name })} value={s.strong} note={t('texte OK (≥ 4,5:1)')} />
              <Swatch name={t('{name} — vive', { name: s.name })} value={s.vivid} note={t('jamais de texte')} />
            </div>
          ))}
        </Space>
        <Title level={5} style={{ marginTop: 20 }}>
          {t('Sombre (extraits)')}
        </Title>
        <Space size={16} wrap>
          <Swatch name={t('{name} (sombre)', { name: 'primary' })} value={colorsDark.primary} />
          <Swatch name={t('{name} (sombre)', { name: 'bgLayout' })} value={colorsDark.bgLayout} />
          <Swatch name={t('{name} (sombre)', { name: 'bgContainer' })} value={colorsDark.bgContainer} />
          <Swatch name={t('{name} (sombre)', { name: 'borderControl' })} value={colorsDark.borderControl} />
        </Space>
      </Section>

      {/* 2. Typographie ---------------------------------------------------- */}
      <Section
        title={t('Typographie — Archivo')}
        hint={t('Graisses 300 / 400 / 600 / 700 uniquement ; Geist Mono pour les cotes et références.')}
      >
        <Space direction="vertical" size={8}>
          <span style={{ fontWeight: 300, fontSize: 20 }}>{t('Archivo 300 — top bar')}</span>
          <span style={{ fontWeight: 400, fontSize: fontSize.base }}>
            {t('Archivo 400 · 14 px — corps, tables, labels')}
          </span>
          <span style={{ fontWeight: 400, fontSize: fontSize.sm }}>
            {t('Archivo 400 · 13 px — champs de saisie')}
          </span>
          <span style={{ fontWeight: 600, fontSize: fontSize.xs }}>
            {t('ARCHIVO 600 · 12 PX — BOUTONS')}
          </span>
          <span
            style={{
              fontWeight: 700,
              fontSize: fontSize.md,
              color: 'var(--ant-color-text-heading)',
            }}
          >
            {t('Archivo 700 · 16 px — titre de carte')}
          </span>
          <span className="da-mono" style={{ fontSize: fontSize.base }}>
            {t('Geist Mono — ARR-2026-000814 · N° pièce 042')}
          </span>
        </Space>
      </Section>

      {/* 3. Grille de rondeur ---------------------------------------------- */}
      <Section
        title={t("Grille de rondeur (règle d'or §4.2)")}
        hint={t("Champs {field} px · cartes {card} px · boutons {field} px · badges {badge} px · modales, dropdowns, popovers, infobulles {card} px · pilules et avatars arrondis. Aucun autre rayon n'existe.", {
          field: radii.field,
          card: radii.card,
          badge: radii.base,
        })}
      >
        <Space size={24} wrap align="end">
          <RadiusSample label={t('Champ — {value} px', { value: radii.field })}>
            <Input aria-label={t('Saisie')} placeholder={t('Saisie')} style={{ width: 160 }} />
          </RadiusSample>
          <RadiusSample label={t('Carte — {value} px', { value: radii.card })}>
            <div
              style={{
                width: 120,
                height: 56,
                borderRadius: radii.card,
                border: '1px solid var(--ant-color-border)',
                background: 'var(--ant-color-bg-container)',
              }}
            />
          </RadiusSample>
          <RadiusSample label={t('Bouton — {value} px', { value: radii.field })}>
            <Button type="primary">{t('Enregistrer')}</Button>
          </RadiusSample>
          <RadiusSample label={t('Badge — {value} px', { value: radii.base })}>
            <StateMark tone="success" icon={<icons.validated size={14} aria-hidden />}>
              {t('Validé')}
            </StateMark>
          </RadiusSample>
          <RadiusSample label={t('Infobulle / Popover — {value} px', { value: radii.card })}>
            <Space>
              <Tooltip title={t('Infobulle {value} px', { value: radii.card })}>
                <Button>Tooltip</Button>
              </Tooltip>
              <Popover content={t('Popover {value} px', { value: radii.card })} title={t('Aperçu')}>
                <Button>Popover</Button>
              </Popover>
            </Space>
          </RadiusSample>
          <RadiusSample label={t('Dropdown — {value} px', { value: radii.card })}>
            <Dropdown
              menu={{
                items: [
                  { key: '1', label: 'Excel' },
                  { key: '2', label: 'CSV' },
                  { key: '3', label: 'PDF' },
                ],
              }}
            >
              <Button>{t('Exporter')}</Button>
            </Dropdown>
          </RadiusSample>
          <RadiusSample label={t('Modale — {value} px', { value: radii.card })}>
            <Button onClick={() => setModalOpen(true)}>{t('Ouvrir la modale')}</Button>
          </RadiusSample>
          <RadiusSample label={t('Pilule')}>
            <span
              className="da-pill"
              style={{
                background: 'var(--ant-color-primary)',
                color: 'var(--ant-color-text-light-solid)',
                fontWeight: 600,
                fontSize: fontSize.xs,
                padding: '2px 10px',
              }}
            >
              {t('12 résultats')}
            </span>
          </RadiusSample>
          <RadiusSample label={t('Avatar — cercle')}>
            <Avatar style={{ background: colors.primary }}>AD</Avatar>
          </RadiusSample>
        </Space>
        <Modal
          title={t('Modale de démonstration')}
          open={modalOpen}
          onOk={() => setModalOpen(false)}
          onCancel={() => setModalOpen(false)}
          okText={t('Fermer')}
        >
          {t('Rayon {value} px, ombre portée réservée aux surfaces flottantes.', { value: radii.card })}
        </Modal>
      </Section>

      {/* 4. Signatures du thème --------------------------------------------- */}
      <Section title={t('Signatures du thème')}>
        <Space direction="vertical" size={16} style={{ width: '100%' }}>
          {/* 1 : barre supérieure posée sur le fond de page */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              height: 56,
              background: 'var(--da-topbar-bg)',
              color: 'var(--da-on-topbar)',
              border: '1px solid var(--da-topbar-line)',
              borderRadius: radii.card,
              overflow: 'hidden',
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 32,
                height: 32,
                marginInlineStart: 12,
                borderRadius: 4,
                background: 'var(--da-topbar-soft)',
              }}
              aria-hidden
            >
              <CollapseGlyph size={20} strokeWidth={1.75} />
            </span>
            <span>
              {t('1 · Barre supérieure posée sur le fond de page ({color}), un filet pour seule limite', {
                color: colors.topbarBg,
              })}
            </span>
          </div>
          {/* 2 : écran courant du panneau de navigation */}
          <div
            style={{
              background: colors.menuSelectedBg,
              color: colors.menuSelectedColor,
              fontWeight: 600,
              padding: '8px 12px',
              borderRadius: radii.field,
            }}
          >
            {t('2 · Écran courant : aplat de toile, libellé blanc ({color})', { color: colors.menuSelectedBg })}
          </div>
          {/* 3 : la marge numérotée */}
          <div
            style={{
              display: 'flex',
              border: '1px solid var(--ant-color-border)',
              borderRadius: radii.card,
              overflow: 'hidden',
              background: 'var(--ant-color-bg-container)',
            }}
          >
            <span
              style={{
                flex: 'none',
                width: 148,
                paddingBlock: 10,
                paddingInlineStart: 12,
                paddingInlineEnd: 18,
                textAlign: 'end',
                fontWeight: 700,
                background: 'var(--da-margin-bg)',
                boxShadow:
                  `inset ${filet}1px 0 0 var(--da-margin-rule), inset ${filet}3px 0 0 var(--da-margin-bg), inset ${filet}4px 0 0 var(--da-margin-rule)`,
              }}
            >
              A-2026-1836
            </span>
            <span style={{ padding: '10px 14px' }}>
              {t('3 · Marge numérotée : le numéro à gauche du double filet rouge')}
            </span>
          </div>
          {/* 5 : cartes plates bordées */}
          <Card size="small">
            {carteAvant}
            <Text strong>{t('aucune ombre')}</Text>
            {carteApres}
          </Card>
          {/* 5-6 : coins nets + états en pastille */}
          <Space wrap size={[16, 8]}>
            <Text>{t('5 · Coins nets (section précédente) · 6 · États en pastille + libellé :')}</Text>
            {semantics.map((s) => (
              <span key={`etat-${s.name}`} className="da-state" style={{ color: s.strong }}>
                <span className="da-state-dot" aria-hidden />
                {s.name}
              </span>
            ))}
            <Text type="secondary">{t('et pastilles vives sans texte :')}</Text>
            {semantics.map((s) => (
              <span
                key={`dot-${s.name}`}
                aria-hidden
                style={{
                  display: 'inline-block',
                  width: 12,
                  height: 12,
                  borderRadius: '50%',
                  background: s.vivid,
                }}
              />
            ))}
          </Space>
        </Space>
      </Section>

      {/* 5. Tables — deux densités ----------------------------------------- */}
      <Section
        title={t('Tables — deux densités (§4.4)')}
        hint={t('Production (size=small, lignes 32-36 px) pour les files et recherches ; consultation (middle, padding 15 px) pour les référentiels et registres.')}
      >
        <Row gutter={24}>
          <Col xs={24} lg={12}>
            <Title level={5}>{t('Production — size="small"')}</Title>
            <Table<DemoRow>
              size="small"
              columns={cols}
              dataSource={rows}
              pagination={false}
            />
          </Col>
          <Col xs={24} lg={12}>
            <Title level={5}>{t('Consultation — size="middle"')}</Title>
            <Table<DemoRow>
              size="middle"
              columns={cols}
              dataSource={rows}
              pagination={false}
            />
          </Col>
        </Row>
      </Section>

      {/* 6. Formulaires ----------------------------------------------------- */}
      <Section
        title={t('Formulaires (§6.2)')}
        hint={t("Densité UNIQUE : les champs et boutons courants sont à 36 px, rayon {value} px, libellés 14 px au-dessus.", { value: radii.field })}
      >
        <Row gutter={24}>
          <Col xs={24} lg={12}>
            <Form layout="vertical" style={{ maxWidth: 400 }}>
              <Form.Item htmlFor="design-objet" label={t('Objet du courrier')}>
                <Input id="design-objet" placeholder={t('ex. Demande de subvention')} />
              </Form.Item>
              <Form.Item htmlFor="design-type" label={t('Type de document')}>
                <Select
                  id="design-type"
                  placeholder={t('Choisir…')}
                  options={[
                    { value: 1, label: t('Facture') },
                    { value: 2, label: t('Contrat') },
                  ]}
                />
              </Form.Item>
              <Form.Item htmlFor="design-date" label={t('Date du courrier')}>
                <DatePicker id="design-date" style={{ width: '100%' }} format="DD/MM/YYYY" />
              </Form.Item>
            </Form>
          </Col>
        </Row>
      </Section>

      {/* 7. Tuiles ---------------------------------------------------------- */}
      <Section
        title={t('Tuiles de synthèse')}
        hint={t('StatTile (pastille décorative) et StatusTile (pastille et chiffre à la couleur d’état) — tuiles de papier.')}
      >
        <Row gutter={[16, 16]}>
          <Col xs={12} lg={6}>
            <StatTile tone="ink" label={t('Documents au fonds')} value={12840} />
          </Col>
          <Col xs={12} lg={6}>
            <StatTile tone="sky" label={t('Lots ce mois')} value={32} />
          </Col>
          <Col xs={12} lg={6}>
            <StatTile tone="violet" label={t('Types actifs')} value={18} />
          </Col>
          <Col xs={12} lg={6}>
            <StatTile tone="coral" label={t('Exports')} value={241} />
          </Col>
          <Col xs={12} lg={6}>
            <StatusTile tone="success" label={t('Traités')} value={182} />
          </Col>
          <Col xs={12} lg={6}>
            <StatusTile tone="warning" label={t('Échéance proche')} value={9} />
          </Col>
          <Col xs={12} lg={6}>
            <StatusTile tone="danger" label={t('En retard')} value={3} />
          </Col>
          <Col xs={12} lg={6}>
            <StatusTile tone="info" label={t('En cours')} value={27} />
          </Col>
        </Row>
      </Section>

      {/* 8. Espacement & ombres --------------------------------------------- */}
      <Section
        title={t('Espacement (8 / 16 / 24 / 28) et ombres')}
        hint={t("Une seule échelle d'espacement ; cartes sans ombre, popovers 0 3px 21px.")}
      >
        <Space direction="vertical" size={8} style={{ marginBottom: 20 }}>
          {[8, 16, 24, 28].map((s) => (
            <div key={s} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div
                style={{
                  width: s * 4,
                  height: 10,
                  background: colors.primarySoft,
                  borderRadius: 2,
                }}
              />
              <Text type="secondary" style={{ fontSize: 12 }}>
                {s} px
              </Text>
            </div>
          ))}
        </Space>
        <Space size={24} wrap>
          <div
            style={{
              width: 180,
              padding: 16,
              borderRadius: radii.card,
              border: '1px solid var(--ant-color-border)',
              background: 'var(--ant-color-bg-container)',
            }}
          >
            {t('Carte plate — aucune ombre')}
          </div>
          <div
            style={{
              width: 180,
              padding: 16,
              borderRadius: radii.card,
              background: 'var(--ant-color-bg-elevated)',
              border: '1px solid var(--ant-color-border-secondary)',
              boxShadow: 'var(--da-shadow-popover)',
            }}
          >
            {t('Surface flottante — 0 3px 21px')}
          </div>
        </Space>
      </Section>
    </div>
  );
}
