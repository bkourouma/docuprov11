'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Alert, Button, Card, Col, Progress, Row, Space, Table, Tooltip, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import dayjs from 'dayjs';
import { PageHeader } from '../../components/PageHeader';
import { KpiCard } from '../../components/KpiCard';
import { EmptyState } from '../../components/EmptyState';
import { StateTag } from '../../components/documents/shared';
import { InfoTooltip } from '../../components/InfoTooltip';
import { LoadFailure } from '../../components/LoadFailure';
import { TableSkeleton } from '../../components/skeletons';
import { AccessDenied } from '../../components/AccessDenied';
import { isForbidden } from '../../components/archives/forbidden';
import { useConfirm, useNotify } from '../../components/feedback';
import { useT } from '../../i18n/LocaleProvider';
import { icons } from '../../theme/icons';
import { fontSize, space } from '../../theme/tokens';
import {
  documentsApi,
  type IntegrityCoverage,
  type IntegritySweepResult,
  type NonCompliantRow,
  type SealFondsResult,
} from '../../lib/archives';

const { Text } = Typography;

/**
 * Bilan CUMULÉ d'un balayage complet — la somme des tranches, plus le fait que l'utilisateur
 * l'ait arrêté en route. `IntegritySweepResult` décrit une seule tranche ; l'écran, lui, rend
 * compte du geste entier.
 */
interface BilanBalayage extends IntegritySweepResult {
  interrompu: boolean;
}

/**
 * Taille d'UNE tranche. Le bouton en enchaîne autant qu'il faut pour couvrir le fonds : découper
 * reste indispensable — chaque contrôle relit le binaire entier, et une requête unique sur un
 * fonds de plusieurs milliers de pièces lirait des dizaines de gigaoctets en tenant la connexion
 * ouverte plusieurs minutes, jusqu'à ce que le navigateur ou le proxy la coupe. C'est donc le
 * NAVIGATEUR qui enchaîne, pas l'utilisateur. L'écran utilise des tranches de 50 ; le serveur
 * accepte jusqu'à 500 par requête.
 */
const TRANCHE = 50;

/**
 * Docu-Archives — Intégrité du fonds.
 *
 * L'onglet « Sécurité et conformité » d'une fiche répond pour UNE pièce. Cet écran répond pour le
 * FONDS, ce qui est la seule échelle à laquelle « nos archives sont contrôlées » veut dire quelque
 * chose. Il porte donc deux choses que la fiche ne peut pas porter :
 *  - la couverture, en chiffres : combien de documents sont mesurables, mesurés, conformes, scellés ;
 *  - le balayage par tranches, qui rattrape le fonds existant sans monopoliser le serveur.
 *
 * Deux compteurs à ne pas confondre, d'où leur séparation visuelle et leurs infobulles :
 * « empreintes posées » dit que la pièce est MESURABLE (l'empreinte est posée à l'ingestion depuis
 * le 2026-09-15), « documents vérifiés » dit qu'on l'a effectivement MESURÉE. Un fonds entièrement
 * mesurable peut n'avoir jamais été mesuré — c'était exactement l'état de la base avant cet écran.
 */
export default function IntegritePage() {
  const { t, tn, locale, format } = useT();
  /** Séparateur d'une énumération : la virgule arabe en arabe. */
  const sep = locale === 'ar' ? '، ' : ', ';
  const notify = useNotify();
  const { confirm } = useConfirm();
  const [couverture, setCouverture] = useState<IntegrityCoverage | null>(null);
  const [nonConformes, setNonConformes] = useState<NonCompliantRow[]>([]);
  const [chargement, setChargement] = useState(true);
  // Dernière lecture en échec : sur un écran probatoire, « Aucun écart constaté » ne se dit
  // JAMAIS sans une réponse réussie, et un compteur illisible n'est pas un zéro.
  const [echecChargement, setEchecChargement] = useState(false);
  // 403 : l'écran dit « accès refusé », sans proposer de réessayer.
  const [refuse, setRefuse] = useState(false);
  const [balayage, setBalayage] = useState(false);
  const [arretDemande, setArretDemande] = useState(false);
  const [dernierPassage, setDernierPassage] = useState<BilanBalayage | null>(null);
  const [progression, setProgression] = useState<{ faits: number; total: number } | null>(null);
  // `useRef` et non un état : la boucle de balayage lit le drapeau À CHAQUE tour, or une closure
  // ne verrait jamais une valeur d'état mise à jour après son démarrage.
  const demandeArret = useRef(false);
  const [scellement, setScellement] = useState(false);
  const [bilanScellement, setBilanScellement] = useState<SealFondsResult | null>(null);

  const charger = useCallback(async () => {
    setChargement(true);
    try {
      const [cov, nc] = await Promise.all([
        documentsApi.integrityCoverage(),
        documentsApi.integrityNonCompliant(),
      ]);
      setCouverture(cov);
      setNonConformes(nc);
      setEchecChargement(false);
    } catch (e) {
      setEchecChargement(true);
      if (isForbidden(e)) setRefuse(true);
      notify.error(e, t('Chargement impossible.'));
    } finally {
      setChargement(false);
    }
  }, [notify, t]);

  useEffect(() => {
    void charger();
  }, [charger]);

  /**
   * Balaie le fonds ENTIER en enchaînant les tranches côté navigateur.
   *
   * Nombre de passes borné à `total / TRANCHE` : le serveur sert toujours les documents dont la
   * vérification est la plus ancienne (jamais vérifiés d'abord), et chaque passage remet ceux
   * qu'il traite en fin de file. Les tranches balaient donc le fonds une fois et une seule, sans
   * curseur à transporter — et la borne interdit la boucle infinie le jour où cette propriété
   * cesserait d'être vraie. Deux autres sorties : une tranche vide (plus rien d'éligible) et la
   * demande d'arrêt de l'utilisateur.
   */
  const balayerLeFonds = async () => {
    // Sans lecture réussie du fonds, « aucun document » serait faux : on ne le dit pas.
    if (!couverture) {
      notify.warning(
        t('Le fonds n’a pas pu être lu : rechargez les indicateurs avant de lancer le contrôle.'),
      );
      return;
    }
    const total = couverture.documents;
    if (total === 0) {
      notify.info(t('Aucun document au fonds.'));
      return;
    }
    setBalayage(true);
    setArretDemande(false);
    demandeArret.current = false;
    setProgression({ faits: 0, total });

    const bilan: BilanBalayage = {
      traites: 0,
      conformes: 0,
      nonConformes: 0,
      empreintesPosees: 0,
      echecs: [],
      restants: 0,
      interrompu: false,
    };

    try {
      const passes = Math.ceil(total / TRANCHE);
      for (let i = 0; i < passes; i++) {
        if (demandeArret.current) {
          bilan.interrompu = true;
          break;
        }
        // Dernière tranche ajustée au reste à parcourir : à taille fixe, elle déborderait et
        // recontrôlerait des pièces déjà vues dans ce même passage — le bilan annoncerait alors
        // plus de documents que n'en compte le fonds, ce qui se lit comme une erreur.
        const taille = Math.min(TRANCHE, total - bilan.traites);
        const res = await documentsApi.sweepIntegrity(taille);
        bilan.traites += res.traites;
        bilan.conformes += res.conformes;
        bilan.nonConformes += res.nonConformes;
        bilan.empreintesPosees += res.empreintesPosees;
        bilan.echecs.push(...res.echecs);
        bilan.restants = res.restants;
        setProgression({ faits: Math.min(bilan.traites, total), total });
        // Tranche vide : plus aucun document éligible (tous sans binaire, par exemple). Continuer
        // ferait tourner la boucle pour rien.
        if (res.traites === 0) break;
        if (bilan.traites >= total) break;
      }

      setDernierPassage(bilan);
      if (bilan.nonConformes > 0) {
        // Pas d'exception à dire : `notify.error` rend sa phrase de repli.
        notify.error(
          undefined,
          tn(
            bilan.nonConformes,
            '{count} document NON conforme — voir la liste ci-dessous.',
            '{count} documents NON conformes — voir la liste ci-dessous.',
          ),
        );
      } else if (bilan.interrompu) {
        notify.warning(
          tn(
            bilan.traites,
            'Balayage interrompu après {count} document contrôlé.',
            'Balayage interrompu après {count} documents contrôlés.',
          ),
        );
      } else {
        notify.success(
          tn(
            bilan.traites,
            '{count} document contrôlé, conforme.',
            '{count} documents contrôlés, tous conformes.',
          ),
        );
      }
      await charger();
    } catch (e) {
      notify.error(e, t('Balayage impossible.'));
      // Le bilan partiel vaut mieux que rien : les tranches déjà passées ont RÉELLEMENT contrôlé
      // leurs documents, et une non-conformité déjà trouvée doit rester à l'écran.
      if (bilan.traites > 0) setDernierPassage({ ...bilan, interrompu: true });
      await charger();
    } finally {
      setBalayage(false);
      setArretDemande(false);
      setProgression(null);
    }
  };

  /**
   * Scelle le fonds par tranches, comme le balayage — mais sur un critère qui RÉTRÉCIT à chaque
   * passage (les documents jamais scellés), donc la boucle s'arrête d'elle-même quand il n'en
   * reste plus. Borne de sécurité malgré tout : un échec systématique sur les mêmes pièces
   * laisserait `restants` constant et ferait tourner la boucle indéfiniment.
   */
  const scellerLeFonds = async () => {
    setScellement(true);
    const cumul: SealFondsResult = { examines: 0, scelles: 0, echecs: [], restants: 0 };
    try {
      const passesMax = Math.ceil((couverture?.documents ?? 0) / TRANCHE) + 1;
      for (let i = 0; i < passesMax; i++) {
        const res = await documentsApi.sealFonds(TRANCHE);
        cumul.examines += res.examines;
        cumul.scelles += res.scelles;
        cumul.echecs.push(...res.echecs);
        cumul.restants = res.restants;
        if (res.examines === 0 || res.restants === 0) break;
        // Aucune pièce scellée alors qu'il en restait : elles échouent toutes, insister est vain.
        if (res.scelles === 0) break;
      }
      setBilanScellement(cumul);
      if (cumul.scelles > 0) {
        notify.success(tn(cumul.scelles, '{count} document scellé.', '{count} documents scellés.'));
      } else {
        notify.info(t('Aucun document à sceller : le fonds est déjà couvert.'));
      }
      await charger();
    } catch (e) {
      notify.error(e, t('Scellement impossible.'));
      if (cumul.scelles > 0) setBilanScellement(cumul);
      await charger();
    } finally {
      setScellement(false);
    }
  };

  /**
   * Le scellement signe et date le document : il ne se défait pas depuis l'application. D'où la
   * seule confirmation de l'écran (le contrôle, lui, ne modifie rien et reste en un clic).
   */
  const demanderScellement = () => {
    const restants = couverture ? couverture.documents - couverture.scelles : 0;
    confirm({
      title: t('Sceller les documents non scellés ?'),
      content: [
        couverture
          ? tn(
              restants,
              '{count} document n’est pas encore scellé.',
              '{count} documents ne sont pas encore scellés.',
            )
          : '',
        t(
          'Chacun recevra une signature et une date du serveur. Un scellement ne peut pas être annulé depuis l’application.',
        ),
      ]
        .filter(Boolean)
        .join(' '),
      kind: 'confirm',
      okText: t('Sceller'),
      onOk: scellerLeFonds,
    });
  };

  const colonnes: TableColumnsType<NonCompliantRow> = [
    {
      title: t('Document'),
      dataIndex: 'label',
      key: 'label',
      render: (value: string, r) => (
        <Link href={`/documents/${r.documentId}`} title={value} className="line-clamp-2">
          {value}
        </Link>
      ),
    },
    {
      title: t('Constaté le'),
      dataIndex: 'dateLastVerified',
      key: 'dateLastVerified',
      width: 170,
      render: (v: string | null) => (v ? format.dateTime(dayjs(v).toDate()) || '—' : '—'),
    },
    {
      title: '',
      key: 'etat',
      width: 180,
      render: () => <StateTag tone="danger">{t('Intégrité non garantie')}</StateTag>,
    },
  ];

  const resteAFaire = couverture ? couverture.jamaisVerifies > 0 : false;
  const fondsVide = couverture?.documents === 0;

  if (refuse) {
    return (
      <div>
        <PageHeader
          title={t('Intégrité du fonds')}
        />
        <Card>
          <AccessDenied />
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t('Intégrité du fonds')}
        actions={
          balayage ? (
            // Un balayage de plusieurs milliers de pièces peut durer : il doit rester
            // interruptible. La tranche en cours va à son terme — l'arrêter au milieu laisserait
            // des documents relus sans verdict enregistré.
            // Bouton NEUTRE : arrêter n'est pas un problème, le rouge est réservé à ce qui en pose un.
            <Button
              disabled={arretDemande}
              onClick={() => {
                demandeArret.current = true;
                setArretDemande(true);
              }}
            >
              {arretDemande ? t('Arrêt demandé…') : t('Arrêter après la tranche en cours')}
            </Button>
          ) : (
            <Space wrap size={space.sm}>
              <Button
                type="primary"
                icon={<icons.check size={16} />}
                disabled={scellement}
                onClick={() => void balayerLeFonds()}
              >
                {t('Contrôler tout le fonds')}
              </Button>
              {/* Action SECONDAIRE : le contrôle est le geste courant, le scellement un rattrapage
                  qu'on ne fait qu'une fois — les documents sont scellés
                  d'office à l'ingestion. Grisé, il dit pourquoi. */}
              <Tooltip
                title={
                  couverture && couverture.scelles >= couverture.documents
                    ? t('Tous les documents sont déjà scellés.')
                    : undefined
                }
              >
                <span>
                  <Button
                    icon={<icons.lock size={16} />}
                    loading={scellement}
                    disabled={!!couverture && couverture.scelles >= couverture.documents}
                    onClick={demanderScellement}
                  >
                    {t('Sceller les documents non scellés')}
                  </Button>
                </span>
              </Tooltip>
            </Space>
          )
        }
      />

      {/* Lecture en échec : les compteurs ci-dessous sont « — » (jamais 0) ou périmés, et on le dit. */}
      {echecChargement && (
        <LoadFailure
          variant="inline"
          title={
            couverture
              ? undefined
              : t('Les indicateurs du fonds n’ont pas pu être chargés : aucun chiffre ci-dessous n’est fiable.')
          }
          onRetry={charger}
        />
      )}

      <Row gutter={[16, 16]} style={{ marginBottom: space.lg }}>
        <Col xs={24} sm={12} lg={8} xl={{ flex: '1 1 0' }}>
          <KpiCard
            label={t('Documents au fonds')}
            value={couverture?.documents ?? null}
            icon="archive"
            loading={chargement}
          />
        </Col>
        <Col xs={24} sm={12} lg={8} xl={{ flex: '1 1 0' }}>
          <KpiCard
            label={t('Empreintes posées')}
            value={
              couverture ? `${couverture.fichiersAvecEmpreinte} / ${couverture.fichiers}` : null
            }
            icon="document"
            hint={t(
              'Une empreinte (SHA-256) est un code calculé à partir du contenu du fichier : il change si le fichier change. Elle rend le fichier MESURABLE. Elle est posée automatiquement à l’entrée au coffre ; un document plus ancien la reçoit à son premier contrôle.',
            )}
            loading={chargement}
          />
        </Col>
        <Col xs={24} sm={12} lg={8} xl={{ flex: '1 1 0' }}>
          <KpiCard
            label={t('Documents vérifiés')}
            value={couverture ? `${couverture.verifies} / ${couverture.documents}` : null}
            icon="check"
            hint={t(
              'Vérifié = on a relu le binaire (le fichier archivé lui-même) sur le coffre et comparé son empreinte. C’est ce chiffre, et non les empreintes posées, qui dit ce qu’on a réellement contrôlé.',
            )}
            tone={fondsVide ? 'default' : resteAFaire ? 'warning' : 'success'}
            loading={chargement}
          />
        </Col>
        <Col xs={24} sm={12} lg={8} xl={{ flex: '1 1 0' }}>
          <KpiCard
            label={t('Non conformes')}
            value={couverture?.nonConformes ?? null}
            icon="alert"
            tone={couverture && couverture.nonConformes > 0 ? 'danger' : 'default'}
            hausseDefavorable
            loading={chargement}
          />
        </Col>
        <Col xs={24} sm={12} lg={8} xl={{ flex: '1 1 0' }}>
          <KpiCard
            label={t('Documents scellés')}
            value={couverture ? `${couverture.scelles} / ${couverture.documents}` : null}
            icon="lock"
            hint={t(
              'Scellé = signé et daté par le serveur. C’est automatique à l’acquisition et à la validation de l’indexation ; les documents plus anciens se rattrapent avec le bouton « Sceller les documents non scellés ».',
            )}
            tone={
              fondsVide
                ? 'default'
                : couverture && couverture.scelles >= couverture.documents
                  ? 'success'
                  : 'warning'
            }
            loading={chargement}
          />
        </Col>
      </Row>

      {/* Progression du balayage en cours. Un balayage long sans retour visible se lit comme une
          application figée : on montre les documents déjà contrôlés, pas un pourcentage seul. */}
      {progression && (
        <Card style={{ marginBottom: space.lg }}>
          <Space direction="vertical" size={space.xs} style={{ width: '100%' }}>
            {/* Annoncé aux lecteurs d'écran à chaque tranche, sans interrompre la lecture. */}
            <Text strong role="status" aria-live="polite">
              {tn(
                progression.total,
                'Contrôle en cours : {faits} / {count} document',
                'Contrôle en cours : {faits} / {count} documents',
                { faits: progression.faits },
              )}
            </Text>
            <Progress
              percent={
                progression.total > 0
                  ? Math.round((progression.faits / progression.total) * 100)
                  : 0
              }
              status="active"
            />
            <Text type="secondary" style={{ fontSize: fontSize.xs }}>
              {t(
                'Le fonds est parcouru par tranches de {tranche} documents, les jamais contrôlés d’abord. Vous pouvez arrêter à tout moment : ce qui est déjà contrôlé reste acquis.',
                { tranche: TRANCHE },
              )}
            </Text>
          </Space>
        </Card>
      )}

      {bilanScellement && (
        <Alert
          style={{ marginBottom: space.lg }}
          type={bilanScellement.echecs.length > 0 ? 'warning' : 'success'}
          showIcon
          message={tn(
            bilanScellement.scelles,
            'Scellement : {count} document scellé',
            'Scellement : {count} documents scellés',
          )}
          description={
            <Space direction="vertical" size={2}>
              {bilanScellement.restants > 0 && (
                <span>
                  {tn(
                    bilanScellement.restants,
                    '{count} document reste non scellé.',
                    '{count} documents restent non scellés.',
                  )}
                </span>
              )}
              {bilanScellement.echecs.length > 0 && (
                <span>
                  {tn(
                    bilanScellement.echecs.length,
                    '{count} échec : {ids}. Un document sans empreinte de référence ne peut pas être scellé — lancez d’abord un contrôle.',
                    '{count} échecs : {ids}. Un document sans empreinte de référence ne peut pas être scellé — lancez d’abord un contrôle.',
                    { ids: bilanScellement.echecs.map((e) => `#${e.documentId}`).join(sep) },
                  )}
                </span>
              )}
            </Space>
          }
        />
      )}

      {/* Compte rendu du passage qu'on vient de lancer — visible seulement après une action, et
          distinct des compteurs ci-dessus qui décrivent l'état du fonds, pas ce dernier geste. */}
      {dernierPassage && (
        <Alert
          style={{ marginBottom: space.lg }}
          type={
            dernierPassage.nonConformes > 0
              ? 'error'
              : dernierPassage.interrompu
                ? 'warning'
                : 'success'
          }
          showIcon
          message={
            dernierPassage.interrompu
              ? tn(
                  dernierPassage.traites,
                  'Balayage interrompu : {count} document contrôlé',
                  'Balayage interrompu : {count} documents contrôlés',
                )
              : tn(
                  dernierPassage.traites,
                  'Fonds contrôlé : {count} document',
                  'Fonds contrôlé : {count} documents',
                )
          }
          description={
            <Space direction="vertical" size={2}>
              <span>
                {[
                  tn(dernierPassage.conformes, '{count} conforme', '{count} conformes'),
                  tn(dernierPassage.nonConformes, '{count} non conforme', '{count} non conformes'),
                  ...(dernierPassage.empreintesPosees > 0
                    ? [
                        tn(
                          dernierPassage.empreintesPosees,
                          '{count} empreinte de référence posée',
                          '{count} empreintes de référence posées',
                        ),
                      ]
                    : []),
                ].join(sep)}
                .
              </span>
              {dernierPassage.restants > 0 && (
                <span>
                  {tn(
                    dernierPassage.restants,
                    '{count} document n’a encore jamais été contrôlé.',
                    '{count} documents n’ont encore jamais été contrôlés.',
                  )}{' '}
                  {t('Relancez le balayage : il reprend là où il s’est arrêté.')}
                </span>
              )}
              {dernierPassage.interrompu && dernierPassage.restants === 0 && (
                <span>
                  {t(
                    'Le fonds n’a pas été parcouru en entier. Relancez le balayage : il reprend par les documents dont le contrôle est le plus ancien.',
                  )}
                </span>
              )}
              {dernierPassage.echecs.length > 0 && (
                <span>
                  {tn(
                    dernierPassage.echecs.length,
                    '{count} document n’a pas pu être contrôlé (erreur technique) : {ids}.',
                    '{count} documents n’ont pas pu être contrôlés (erreur technique) : {ids}.',
                    { ids: dernierPassage.echecs.map((e) => `#${e.documentId}`).join(sep) },
                  )}
                </span>
              )}
            </Space>
          }
        />
      )}

      <Card
        title={
          <Space size={space.sm}>
            <span>{t('Documents non conformes')}</span>
            <InfoTooltip
              title={t(
                'Le binaire (le fichier archivé lui-même) a changé sur le coffre depuis son archivage, ou il a disparu. Ouvrez la fiche pour voir quel fichier est en cause.',
              )}
            >
              <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                {t('que signale cette liste ?')}
              </Text>
            </InfoTooltip>
          </Space>
        }
        className="da-flush-card"
        styles={{ body: { padding: 0 } }}
        style={{ marginBottom: space.lg }}
      >
        {chargement && !couverture ? (
          // Premier chargement : squelette, pas une phrase rassurante en attendant la réponse.
          <TableSkeleton columns={3} label={t('Chargement des documents non conformes…')} />
        ) : echecChargement ? (
          // Échec de lecture : JAMAIS « Aucun écart constaté » sans réponse réussie.
          <LoadFailure
            compact
            title={t('La liste des documents non conformes n’a pas pu être chargée')}
            onRetry={charger}
          />
        ) : !chargement && nonConformes.length === 0 ? (
          <Space direction="vertical" size={space.xs} style={{ width: '100%' }}>
            <EmptyState compact icon="check" title={t('Aucun écart constaté')} />
            {/* Formulation prudente à dessein : ne rien avoir constaté n'est PAS la même chose
                qu'avoir tout contrôlé. Sur un écran d'archivage probatoire, laisser croire l'un
                pour l'autre serait le pire service à rendre. */}
            <Text
              type="secondary"
              style={{
                display: 'block',
                fontSize: fontSize.xs,
                textAlign: 'center',
                padding: `0 ${space.md}px ${space.md}px`,
              }}
            >
              {fondsVide
                ? t('Aucun document au fonds.')
                : resteAFaire
                  ? t('Sur les documents déjà contrôlés — il en reste à passer en revue.')
                  : t('Sur l’ensemble des documents du fonds, tous contrôlés.')}
            </Text>
          </Space>
        ) : (
          <Table
            rowKey="documentId"
            columns={colonnes}
            dataSource={nonConformes}
            loading={chargement}
            size="small"
            scroll={{ x: 'max-content' }}
            pagination={false}
          />
        )}
      </Card>

      <Alert
        type="info"
        showIcon
        message={t('Ce que ce contrôle établit')}
        description={
          <>
            {t(
              'Le balayage relit chaque binaire (le fichier archivé lui-même) sur le coffre et compare son empreinte SHA-256 (un code calculé à partir du contenu du fichier : il change dès que le fichier change) à celle enregistrée. Il parcourt le fonds par tranches de {tranche} documents, en commençant par ceux qui n’ont jamais été contrôlés — le découpage évite de tenir le serveur des minutes durant sur un fonds volumineux, mais les tranches s’enchaînent seules jusqu’au bout.',
              { tranche: TRANCHE },
            )}
            <br />
            {t(
              'Un document sans empreinte de référence — cas de documents plus anciens — la reçoit à son premier passage. Cela authentifie les contrôles suivants, mais n’établit rien sur le passé du fichier. Le scellement est une opération distincte : bouton « Sceller les documents non scellés » ci-dessus, ou onglet « Sécurité et conformité » d’une fiche.',
            )}
          </>
        }
      />
    </div>
  );
}
