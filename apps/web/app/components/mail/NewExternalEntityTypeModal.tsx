'use client';

import { useEffect, useRef, useState } from 'react';
import { Input, Modal, Typography } from 'antd';
import type { InputRef } from 'antd';
import { FormField } from '../FieldLabel';
import { useNotify } from '../feedback';
import { externalEntityTypesApi, type ExternalEntityTypeRow } from '../../lib/courriers';
import { useT } from '../../i18n/LocaleProvider';

/**
 * Création d'un type d'entité externe (§16) depuis l'écran des entités externes — le type se crée
 * là où on en a besoin, sans quitter la saisie du correspondant (l'écran dédié a été retiré).
 *
 * `onCreated` reçoit le type créé pour que l'appelant rafraîchisse sa liste ET le sélectionne : une
 * création suivie d'un choix manuel dans le select serait un pas de plus pour rien.
 */
export function NewExternalEntityTypeModal({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (created: ExternalEntityTypeRow) => void;
}) {
  const notify = useNotify();
  const { t } = useT();
  const labelRef = useRef<InputRef>(null);
  const [label, setLabel] = useState('');
  const [busy, setBusy] = useState(false);

  // Repart d'un champ vide à chaque ouverture : sinon un abandon laisserait sa saisie à la suivante.
  useEffect(() => {
    if (open) setLabel('');
  }, [open]);

  const submit = async () => {
    const value = label.trim();
    // `busy` : Entrée répétée ou double clic ne créent pas deux types.
    if (!value || busy) return;
    setBusy(true);
    try {
      const created = await externalEntityTypesApi.create({ label: value });
      notify.success(t('Type d’entité externe créé'));
      onCreated(created);
      onClose();
    } catch (e) {
      // Le back normalise et dédoublonne les libellés (§16) : son message porte le motif exact.
      notify.error(e, t('Création impossible.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      onOk={() => void submit()}
      okText={t('Créer')}
      cancelText={t('Annuler')}
      okButtonProps={{ loading: busy, disabled: !label.trim() }}
      title={t("Nouveau type d'entité externe")}
      destroyOnHidden
      afterOpenChange={(opened) => opened && labelRef.current?.focus()}
    >
      <Typography.Paragraph type="secondary" style={{ marginTop: 0 }}>
        {t(
          "Catégorie de correspondant (ex. Ministère, Entreprise). Les libellés sont normalisés et dédoublonnés à l'enregistrement.",
        )}
      </Typography.Paragraph>
      <FormField
        label={t('Libellé')}
        required
        help={label.trim() ? undefined : t('Le libellé est obligatoire pour créer le type.')}
      >
        <Input
          id="new-entity-type-label"
          ref={labelRef}
          autoFocus
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onPressEnter={() => void submit()}
          placeholder={t('Ex. Ministère')}
        />
      </FormField>
    </Modal>
  );
}
