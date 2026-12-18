'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Card, Checkbox, Col, Input, Row, Space, Typography } from 'antd';
import { motion } from 'motion/react';
import { apiDownload, apiJson } from '../lib/api';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { LoadFailure } from '../components/LoadFailure';
import { TableSkeleton } from '../components/skeletons';
import { useNotify } from '../components/feedback';
import { useT } from '../i18n/LocaleProvider';
import { icons, type IconName } from '../theme/icons';
import { fade } from '../theme/motion';
import { fontSize, radii } from '../theme/tokens';
import { toggleResultsLabel } from './selection-labels';

const { Text, Paragraph } = Typography;

/**
 * Aperçu de feuille A4 : ces deux valeurs simulent le papier et l'encre d'une
 * impression, pas des surfaces de l'interface — elles ne suivent donc pas le
 * mode sombre (dérogation, cf. specs/002-relook/plan.md arbitrage n°13).
 */
const SHEET_PAPER = '#ffffff';
const SHEET_INK = '#111111';

interface Category {
  code: string;
  label: string;
  isBlank: boolean;
}
interface Item {
  id: number;
  label: string;
  depth: number;
}

/** Pick a coherent icon for a category code. */
function categoryIcon(cat: Category): IconName {
  if (cat.isBlank) return 'qr';
  const c = cat.code.toUpperCase();
  if (c.includes('TYPE')) return 'documentType';
  if (c.includes('PLAN') || c.includes('CLASS')) return 'classification';
  if (c.includes('DOSSIER')) return 'dossier';
  if (c.includes('LOC') || c.includes('GEO')) return 'geolocalisation';
  return 'folderTree';
}

/** Petit motif QR (mock) pour l'aperçu de la feuille. */
function QrMock({ size = 96 }: { size?: number }) {
  const cells = [
    [1, 1, 1, 0, 1, 0, 1, 1, 1],
    [1, 0, 1, 0, 0, 1, 1, 0, 1],
    [1, 1, 1, 0, 1, 0, 1, 1, 1],
    [0, 0, 0, 0, 1, 1, 0, 0, 0],
    [1, 0, 1, 1, 0, 1, 1, 1, 0],
    [0, 1, 0, 1, 1, 0, 0, 1, 1],
    [1, 1, 1, 0, 0, 1, 1, 0, 1],
    [1, 0, 1, 1, 1, 0, 1, 1, 0],
    [1, 1, 1, 0, 1, 1, 0, 0, 1],
  ];
  const n = cells.length;
  const s = size / n;
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden>
      <rect width={size} height={size} fill={SHEET_PAPER} />
      {cells.flatMap((row, y) =>
        row.map((v, x) =>
          v ? (
            <rect key={`${x}-${y}`} x={x * s} y={y * s} width={s} height={s} fill={SHEET_INK} />
          ) : null,
        ),
      )}
    </svg>
  );
}

/** Aperçu d'une feuille d'intercalaire A4 (vignette). */
function SheetPreview({ label, isBlank }: { label: string; isBlank: boolean }) {
  const { t } = useT();
  return (
    <div
      style={{
        aspectRatio: '1 / 1.414',
        width: '100%',
        maxWidth: 240,
        margin: '0 auto',
        background: SHEET_PAPER,
        border: '1px solid var(--ant-color-border)',
        borderRadius: radii.sm,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 16,
        padding: 20,
      }}
    >
      <QrMock size={104} />
      <div style={{ textAlign: 'center' }}>
        <div
          className="da-mono"
          style={{ fontSize: 11, color: 'var(--ant-color-text-tertiary)', letterSpacing: '0.08em' }}
        >
          {t('INTERCALAIRE')}
        </div>
        <div style={{ fontSize: 16, fontWeight: 700, marginTop: 4, color: SHEET_INK }}>
          {isBlank ? t('Séparateur vierge') : label || t('Libellé de l’élément')}
        </div>
      </div>
    </div>
  );
}

export default function IntercalairesPage() {
  const { t, tn } = useT();
  const notify = useNotify();
  const [categories, setCategories] = useState<Category[]>([]);
  const [categoriesFailed, setCategoriesFailed] = useState(false);
  const [category, setCategory] = useState('TYPE_DOCUMENT');
  const [items, setItems] = useState<Item[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadCategories = useCallback(async () => {
    try {
      const cats = await apiJson<Category[]>('/intercalaires/categories');
      setCategories(cats);
      setCategoriesFailed(false);
      if (cats.length && !cats.some((c) => c.code === category)) setCategory(cats[0]!.code);
    } catch {
      setCategoriesFailed(true);
    }
  }, []);

  useEffect(() => {
    void loadCategories();
  }, [loadCategories]);

  const [loadFailed, setLoadFailed] = useState(false);
  const loadItems = useCallback(async (cat: string) => {
    setLoading(true);
    setSelected([]);
    setQuery('');
    try {
      setItems(await apiJson<Item[]>(`/intercalaires/items?category=${cat}`));
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadItems(category);
  }, [category, loadItems]);

  const current = categories.find((c) => c.code === category);
  const isBlank = current?.isBlank ?? false;
  const canGenerate = isBlank || selected.length > 0;

  const filtered = useMemo(
    () =>
      query.trim()
        ? items.filter((it) => it.label.toLowerCase().includes(query.toLowerCase()))
        : items,
    [items, query],
  );
  const allFilteredSelected =
    filtered.length > 0 && filtered.every((it) => selected.includes(it.id));

  const toggleAll = () => {
    if (allFilteredSelected) {
      const ids = new Set(filtered.map((it) => it.id));
      setSelected((s) => s.filter((x) => !ids.has(x)));
    } else {
      setSelected((s) => Array.from(new Set([...s, ...filtered.map((it) => it.id)])));
    }
  };

  const previewLabel = useMemo(() => {
    const firstSel = items.find((it) => it.id === selected[0]);
    return firstSel?.label ?? '';
  }, [items, selected]);

  const generate = useCallback(async () => {
    if (busy) return;
    setBusy(true);
    try {
      const name = await apiDownload(
        '/intercalaires/generate',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ category, itemIds: selected }),
        },
        'intercalaires.pdf',
      );
      notify.success(t('Intercalaires générés : {name}', { name }));
    } catch (e) {
      notify.error(e, t('Génération impossible.'));
    } finally {
      setBusy(false);
    }
  }, [busy, category, selected, notify, t]);

  return (
    <div>
      <PageHeader title={t('Génération d’intercalaires')} />

      <Row gutter={[16, 16]} align="top">
        {/* Sélecteur de catégorie */}
        <Col xs={24} md={8} lg={6}>
          <Card title={t('Catégorie')} styles={{ body: { padding: 8 } }}>
            {categoriesFailed && categories.length === 0 ? (
              <LoadFailure
                compact
                title={t('Les catégories n’ont pas pu être chargées')}
                onRetry={loadCategories}
              />
            ) : (
              <Space direction="vertical" size={4} style={{ width: '100%' }}>
                {categories.map((c) => {
                  const Glyph = icons[categoryIcon(c)];
                  const active = c.code === category;
                  return (
                    <Button
                      key={c.code}
                      type={active ? 'default' : 'text'}
                      block
                      aria-pressed={active}
                      icon={<Glyph size={18} strokeWidth={1.75} />}
                      onClick={() => setCategory(c.code)}
                      style={{
                        height: 40,
                        justifyContent: 'flex-start',
                        fontWeight: active ? 600 : 400,
                        // Catégorie active : teinte de la marque, bordure comprise.
                        ...(active
                          ? {
                              background: 'var(--ant-color-primary-bg)',
                              borderColor: 'var(--ant-color-primary)',
                              color: 'var(--ant-color-primary)',
                            }
                          : {}),
                      }}
                    >
                      {c.label}
                    </Button>
                  );
                })}
              </Space>
            )}
          </Card>
        </Col>

        {/* Liste des éléments */}
        <Col xs={24} md={16} lg={12}>
          <Card
            title={current?.label ?? t('Éléments')}
            extra={
              !isBlank &&
              filtered.length > 0 && (
                <Space>
                  <Badge
                    count={selected.length}
                    color="var(--ant-color-primary)"
                    showZero={false}
                  />
                  <Button onClick={toggleAll}>
                    {toggleResultsLabel(query.trim() !== '', allFilteredSelected, t)}
                  </Button>
                </Space>
              )
            }
          >
            {isBlank ? (
              <Alert
                type="info"
                showIcon
                icon={<icons.qr size={20} />}
                message={t('Séparateur vierge')}
                description={t('Une feuille unique à QR code sera générée. Aucune sélection nécessaire.')}
              />
            ) : loading ? (
              <TableSkeleton rows={6} columns={1} />
            ) : loadFailed && items.length === 0 ? (
              <LoadFailure
                title={t('Les éléments n’ont pas pu être chargés')}
                onRetry={() => loadItems(category)}
              />
            ) : items.length === 0 ? (
              <EmptyState icon="folderTree" title={t('Aucun élément')} />
            ) : (
              <>
                <Input
                  allowClear
                  placeholder={t('Filtrer les éléments…')}
                  prefix={
                    <icons.search
                      size={16}
                      strokeWidth={1.75}
                      style={{ color: 'var(--ant-color-text-tertiary)' }}
                    />
                  }
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  style={{ marginBottom: 12 }}
                />
                <motion.div
                  key={category}
                  variants={fade}
                  initial="hidden"
                  animate="show"
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                    maxHeight: 420,
                    overflow: 'auto',
                  }}
                >
                  {filtered.length === 0 ? (
                    <EmptyState compact icon="search" title={t('Aucun résultat')} />
                  ) : (
                    filtered.map((it) => (
                      <label
                        key={it.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          padding: '6px 8px',
                          paddingInlineStart: 8 + it.depth * 20,
                          borderRadius: radii.base,
                          cursor: 'pointer',
                        }}
                      >
                        <Checkbox
                          checked={selected.includes(it.id)}
                          onChange={(e) =>
                            setSelected((s) =>
                              e.target.checked ? [...s, it.id] : s.filter((x) => x !== it.id),
                            )
                          }
                        />
                        <span>{it.label}</span>
                      </label>
                    ))
                  )}
                </motion.div>
              </>
            )}
            {/* Barre d'action : au bas de la carte de la liste, et collée au bas de la fenêtre
                quand la carte dépasse (jamais au milieu du contenu). */}
            <div
              style={{
                position: 'sticky',
                bottom: 0,
                zIndex: 5,
                marginTop: 16,
                paddingTop: 12,
                background: 'var(--ant-color-bg-container)',
                borderTop: '1px solid var(--ant-color-border-secondary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <Text type="secondary">
                {isBlank
                  ? t('Séparateur vierge — 1 feuille')
                  : tn(selected.length, '{count} élément sélectionné', '{count} éléments sélectionnés')}
              </Text>
              <Space wrap>
                {/* Vide TOUTE la sélection, y compris les éléments que le filtre masque (le bouton
                    de la carte, lui, ne touche qu'aux éléments filtrés). */}
                {!isBlank && selected.length > 0 && (
                  <Button onClick={() => setSelected([])}>{t('Tout désélectionner')}</Button>
                )}
                <Button
                  type="primary"
                  icon={<icons.qr size={18} />}
                  disabled={!canGenerate}
                  loading={busy}
                  onClick={generate}
                >
                  {t('Générer le PDF')}
                </Button>
              </Space>
            </div>
          </Card>
        </Col>

        {/* Aperçu */}
        <Col xs={24} lg={6}>
          <Card title={t('Aperçu de la feuille')}>
            <SheetPreview label={previewLabel} isBlank={isBlank} />
            <Paragraph
              type="secondary"
              style={{ fontSize: fontSize.xs, textAlign: 'center', marginTop: 12, marginBottom: 0 }}
            >
              {isBlank
                ? t('Une feuille unique sera générée.')
                : selected.length > 0
                  ? tn(selected.length, '{count} feuille sera générée.', '{count} feuilles seront générées.')
                  : t('Sélectionnez des éléments pour générer leurs feuilles.')}
            </Paragraph>
          </Card>
        </Col>
      </Row>
    </div>
  );
}
