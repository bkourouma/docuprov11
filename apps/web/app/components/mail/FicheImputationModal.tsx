'use client';

import { useCallback, useEffect, useState } from 'react';
import { App, Button, Modal, Space } from 'antd';
import { EmptyState } from '../EmptyState';
import { PdfViewer } from '../viewer/PdfViewer';
import { errorMessage } from '../../lib/api';
import { downloadFicheImputation, ficheImputationPdfUrl } from '../../lib/courriers';
import { space } from '../../theme/tokens';
import { useT } from '../../i18n/LocaleProvider';

/**
 * Fiche d'Imputation (§09) : aperçu PDF + Imprimer + Télécharger (DOCX).
 * Le DOCX remplit le gabarit du Sénat (fidèle) ; le PDF est un re-rendu de contenu identique —
 * le source, lui, convertit le DOCX, ce que la stack V6 ne permet pas (écart validé).
 */
export function FicheImputationModal({
  mailId,
  onClose,
}: {
  mailId: number | null;
  onClose: () => void;
}) {
  const { message } = App.useApp();
  const { t } = useT();
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);

  // Génère l'aperçu à l'ouverture ; le blob est révoqué à la fermeture (pas de fuite mémoire).
  useEffect(() => {
    if (mailId == null) return;
    let cancelled = false;
    let created: string | null = null;
    setLoading(true);
    setUrl(null);
    void (async () => {
      try {
        const u = await ficheImputationPdfUrl(mailId);
        if (cancelled) {
          URL.revokeObjectURL(u);
          return;
        }
        created = u;
        setUrl(u);
      } catch (e) {
        if (!cancelled) message.error(errorMessage(e, t('Fiche indisponible.'), t));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
      if (created) URL.revokeObjectURL(created);
    };
  }, [mailId, message, t]);

  // Impression : on imprime le blob déjà chargé plutôt que de régénérer un second PDF.
  // (La visionneuse expose le même bouton dans sa barre d'outils ; celui-ci reste en pied
  // de fenêtre car c'est l'action attendue sur une fiche d'imputation.)
  const print = useCallback(() => {
    if (!url) return;
    const frame = document.createElement('iframe');
    frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
    frame.src = url;
    frame.onload = () => {
      frame.contentWindow?.focus();
      frame.contentWindow?.print();
    };
    document.body.appendChild(frame);
    window.setTimeout(() => frame.remove(), 120_000);
  }, [url]);

  const download = useCallback(async () => {
    if (mailId == null) return;
    setBusy(true);
    try {
      await downloadFicheImputation(mailId);
      message.success(t('Fiche téléchargée (DOCX).'));
    } catch (e) {
      message.error(errorMessage(e, t('Téléchargement impossible.'), t));
    } finally {
      setBusy(false);
    }
  }, [mailId, message, t]);

  return (
    <Modal
      open={mailId != null}
      onCancel={onClose}
      // Objet responsive (AntD 5.29 `Modal.js:129-146`) : une largeur en POURCENTAGE n'est
      // jamais relevée sur mobile — 70 % d'un écran de 360 ne laisse que 252 px utiles pour une
      // visionneuse PDF. Le plafonnement `calc(100vw - 16px)` d'AntD est un MAXIMUM, il ne
      // corrige donc pas ce cas. Sous 768 px : pleine largeur. Au-dessus : 70 %, inchangé.
      width={{ xs: '100%', md: '70%' }}
      style={{ top: space.xl }}
      destroyOnHidden
      title={t("Fiche d'imputation")}
      footer={
        // Actions sur le document à gauche, sortie à droite : le pied reste lisible même quand
        // les libellés s'allongent.
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: space.sm }}>
          <Space size="small">
            <Button onClick={print} disabled={!url}>
              {t('Imprimer')}
            </Button>
            <Button loading={busy} onClick={() => void download()}>
              {t('Télécharger (DOCX)')}
            </Button>
          </Space>
          <Button type="primary" onClick={onClose}>
            {t('Fermer')}
          </Button>
        </div>
      }
    >
      <div style={{ height: 'calc(100vh - 260px)' }}>
        <PdfViewer
          src={url}
          loading={loading}
          fileName={`fiche-imputation-${mailId ?? ''}.pdf`}
          empty={<EmptyState compact icon="document" title={t('Aperçu indisponible')} />}
        />
      </div>
    </Modal>
  );
}
