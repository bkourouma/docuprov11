'use client';

import { useEffect, useRef, useState } from 'react';
import { Input, Modal, Select, Space } from 'antd';
import type { InputRef } from 'antd';
import { FormField } from '../FieldLabel';
import { LoadFailure } from '../LoadFailure';
import { useNotify } from '../feedback';
import {
  externalEntitiesApi,
  type ExternalEntityRow,
  type ExternalEntityTypeRow,
} from '../../lib/courriers';

/** Validation d'adresse identique à celle de l'écran des entités externes (alignée sur l'API). */
const isValidEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

/**
 * Création d'un correspondant (§17) depuis l'écran où on en a besoin — à l'enregistrement, le
 * bureau d'ordre découvre l'expéditeur en ouvrant le courrier et ne doit pas quitter sa saisie
 * pour le créer.
 *
 * `onCreated` reçoit la ligne créée pour que l'appelant l'ajoute à sa liste ET la sélectionne.
 * Seul le nom est requis, comme côté API (`createExternalEntitySchema`).
 */
export function NewExternalEntityModal({
  open,
  onClose,
  onCreated,
  types,
  typesFailed = false,
  onRetryTypes,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (created: ExternalEntityRow) => void;
  /** Types proposés — liste déjà chargée par l'appelant (le type reste facultatif). */
  types: ExternalEntityTypeRow[];
  /** La liste `types` n'a pas pu être chargée : la modale le dit au lieu de proposer une liste vide. */
  typesFailed?: boolean;
  /** Relance le chargement des types (bouton « Réessayer » de l'état d'échec). */
  onRetryTypes?: () => void | Promise<void>;
}) {
  const notify = useNotify();
  const labelRef = useRef<InputRef>(null);
  const [label, setLabel] = useState('');
  const [typeId, setTypeId] = useState<number | null>(null);
  const [email, setEmail] = useState('');
  const [tel, setTel] = useState('');
  const [busy, setBusy] = useState(false);

  // Repart d'un formulaire vide à chaque ouverture : un abandon ne doit rien laisser à la suivante.
  useEffect(() => {
    if (open) {
      setLabel('');
      setTypeId(null);
      setEmail('');
      setTel('');
    }
  }, [open]);

  const emailInvalid = email.trim().length > 0 && !isValidEmail(email);

  const submit = async () => {
    const nom = label.trim();
    // `busy` : Entrée répétée ou double clic ne créent pas deux correspondants.
    if (!nom || emailInvalid || busy) return;
    setBusy(true);
    try {
      const created = await externalEntitiesApi.create({
        label: nom,
        externalEntityTypeId: typeId ?? undefined,
        email: email.trim() || undefined,
        telephone: tel.trim() || undefined,
      });
      notify.success('Correspondant créé');
      onCreated(created);
      onClose();
    } catch (e) {
      notify.error(e, 'Création impossible.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      onOk={() => void submit()}
      okText="Créer"
      cancelText="Annuler"
      okButtonProps={{ loading: busy, disabled: !label.trim() || emailInvalid }}
      title="Nouvel expéditeur (entité externe)"
      destroyOnHidden
      afterOpenChange={(opened) => opened && labelRef.current?.focus()}
    >
      <Space direction="vertical" size="middle" style={{ width: '100%' }}>
        <FormField
          label="Nom"
          required
          help={label.trim() ? undefined : 'Le nom est obligatoire pour créer l’expéditeur.'}
        >
          <Input
            id="new-entity-label"
            ref={labelRef}
            autoFocus
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            onPressEnter={() => void submit()}
            placeholder="Ex. Ministère des Finances"
          />
        </FormField>
        {/* Liste de choix non chargée : on le dit (et on propose de réessayer) au lieu de
            présenter un sélecteur vide. */}
        {typesFailed ? (
          <LoadFailure compact title="Les types n’ont pas pu être chargés" onRetry={onRetryTypes} />
        ) : (
          <FormField label="Type" optional>
            <Select
              id="new-entity-type"
              style={{ width: '100%' }}
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder="—"
              value={typeId ?? undefined}
              onChange={(v) => setTypeId((v as number) ?? null)}
              options={types.map((t) => ({ value: t.externalEntityTypeId, label: t.label }))}
            />
          </FormField>
        )}
        <FormField
          label="E-mail"
          optional
          error={emailInvalid ? 'Adresse e-mail invalide' : undefined}
        >
          <Input
            id="new-entity-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onPressEnter={() => void submit()}
            status={emailInvalid ? 'error' : undefined}
            placeholder="contact@exemple.org"
          />
        </FormField>
        <FormField label="Téléphone" optional>
          <Input
            id="new-entity-tel"
            value={tel}
            onChange={(e) => setTel(e.target.value)}
            placeholder="+221 …"
          />
        </FormField>
      </Space>
    </Modal>
  );
}
