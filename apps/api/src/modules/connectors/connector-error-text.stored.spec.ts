import {
  ConnectorAuthError,
  ConnectorConfigError,
  ConnectorItemRejectedError,
  ConnectorQuotaError,
  ConnectorRegistry,
  OAuthApiError,
  OAuthHostError,
  SsrfError,
} from '@archivage/connectors';
import { runWithLocale, type Locale, type Messages } from '../../i18n';
import { ConnectorsService } from './connectors.service';
import { translateStoredConnectorError } from './connector-error-text';

const LOCALES: Locale[] = ['fr', 'en', 'es', 'ar'];
const tr = (locale: Locale, message: string | null | undefined, registry?: Messages) =>
  runWithLocale(locale, () => translateStoredConnectorError(message, registry));

const PASSWORD = 'Mot-de-passe-factice-123';

describe('translateStoredConnectorError', () => {
  it('fr : identique au caractère près (clé exacte, gabarit, inconnu)', () => {
    for (const m of [
      'fichier trop volumineux',
      'type de fichier non accepté (pdf)',
      'quota atteint : reprise automatique dans 15 min',
      'texte totalement inconnu',
    ]) {
      expect(tr('fr', m)).toBe(m);
    }
  });

  it('clé exacte traduite en en/es/ar', () => {
    expect(tr('en', 'fichier trop volumineux')).toBe('file too large');
    expect(tr('es', 'fichier trop volumineux')).toBe('archivo demasiado grande');
    expect(tr('ar', 'fichier trop volumineux')).toBe('الملف كبير جدًا');
    expect(tr('en', 'type de fichier non accepté (sans extension)')).toBe(
      'file type not accepted (no extension)',
    );
    expect(tr('en', 'type de connecteur absent du registre')).toBe(
      'connector type missing from the registry',
    );
  });

  it('gabarit avec variable : valeur conservée', () => {
    expect(tr('en', 'type de fichier non accepté (pdf)')).toBe('file type not accepted (pdf)');
    expect(tr('es', 'type de fichier non accepté (exe)')).toBe('tipo de archivo no aceptado (exe)');
    expect(tr('ar', 'quota atteint : reprise automatique dans 15 min')).toContain('15');
    expect(tr('en', 'quota atteint : reprise automatique dans 15 min')).toBe(
      'quota reached: automatic resume in 15 min',
    );
  });

  it('variable contenant des accolades : jamais ré-interprétée', () => {
    expect(tr('en', 'type de fichier non accepté ({extension})')).toBe(
      'file type not accepted ({extension})',
    );
    expect(tr('en', 'type de fichier non accepté ({detail})')).toBe(
      'file type not accepted ({detail})',
    );
    expect(tr('en', 'détection des suppressions impossible : {minutes} {detail}')).toBe(
      'deletion detection impossible: {minutes} {detail}',
    );
  });

  it('null, undefined et chaîne vide rendus tels quels', () => {
    expect(tr('en', null)).toBeNull();
    expect(tr('en', undefined)).toBeUndefined();
    expect(tr('en', '')).toBe('');
  });

  it('message tronqué, altéré ou avec suite : inchangé', () => {
    for (const m of [
      'type de fichier non accepté (pdf',
      'Type de fichier non accepté (pdf)',
      'type de fichier non accepté (pdf) suite',
      'fichier trop volumineux.',
      ' fichier trop volumineux',
      'quota atteint : reprise automatique dans  min',
    ]) {
      expect(tr('en', m)).toBe(m);
    }
  });

  it('détail traduit récursivement (profondeur 2), au-delà inchangé', () => {
    expect(tr('en', 'détection des suppressions impossible : fichier trop volumineux')).toBe(
      'deletion detection impossible: file too large',
    );
    expect(
      tr(
        'en',
        'détection des suppressions impossible : détection des suppressions impossible : fichier trop volumineux',
      ),
    ).toBe('deletion detection impossible: deletion detection impossible: file too large');
    const fr = 'détection des suppressions impossible : ';
    const en = 'deletion detection impossible: ';
    // Le message lui-même + 2 niveaux de détail sont traduits ; le niveau suivant reste inchangé.
    expect(tr('en', `${fr}${fr}${fr}${fr}fichier trop volumineux`)).toBe(
      `${en}${en}${en}${fr}fichier trop volumineux`,
    );
  });

  it('détail inconnu conservé tel quel', () => {
    expect(tr('es', 'détection des suppressions impossible : IMAP 500')).toBe(
      'detección de eliminaciones imposible: IMAP 500',
    );
  });

  it('gabarits à contenu littéral trop court ignorés ; variable répétée = même valeur', () => {
    const registry: Messages = {
      '{entete} : {detail}': { en: '{entete}: {detail}', es: 'x', ar: 'x' },
      'copie {a} puis encore {a}': { en: 'copy {a} then {a} again', es: 'x', ar: 'x' },
    };
    expect(tr('en', 'a : b', registry)).toBe('a : b');
    expect(tr('en', 'copie ZZ puis encore ZZ', registry)).toBe('copy ZZ then ZZ again');
    expect(tr('en', 'copie ZZ puis encore YY', registry)).toBe('copie ZZ puis encore YY');
  });

  it('ne lève jamais (registre défaillant)', () => {
    const bad = new Proxy({} as Messages, {
      ownKeys: () => {
        throw new Error('boom');
      },
    });
    expect(tr('en', 'quelque chose', bad)).toBe('quelque chose');
  });

  it('chaque clé de worker est traduite dans les 3 langues', () => {
    const keys = [
      'fichier trop volumineux',
      'configuration des droits invalide : document non créé',
      'erreur de traitement : document non créé',
      'passe abandonnée (en cours depuis plus de 2 h) : fermée comme échouée',
    ];
    for (const k of keys) for (const l of ['en', 'es', 'ar'] as Locale[]) expect(tr(l, k)).not.toBe(k);
  });
});

describe('ConnectorsService : lecture traduite', () => {
  const baseRow = {
    gedSourceConnectorId: 1,
    label: 'Source',
    connectorType: 'fake',
    mode: 0,
    status: 1,
    config: {},
    credentialsEnc: null,
    credentialsRef: null,
    credentialsExpiresAt: null,
    syncIntervalMinutes: null,
    targetDossierId: null,
    lastSyncAt: null,
    lastSuccessAt: null,
    lastError: 'fichier trop volumineux',
    isActive: true,
    createdAt: new Date('2026-11-20T10:00:00Z'),
    updatedAt: new Date('2026-11-20T10:00:00Z'),
  };
  function make() {
    const prisma = {
      gedSourceConnector: { findUnique: jest.fn().mockResolvedValue(baseRow) },
      gedSourceSyncRun: {
        findMany: jest.fn().mockResolvedValue([
          {
            gedSourceSyncRunId: BigInt(1),
            connectorId: 1,
            status: 2,
            startedAt: new Date('2026-11-20T10:00:00Z'),
            finishedAt: null,
            itemsSeen: 0,
            itemsCreated: 0,
            itemsUpdated: 0,
            itemsDeleted: 0,
            itemsDuplicate: 0,
            itemsFailed: 0,
            errorMessage: 'quota atteint : reprise automatique dans 15 min',
          },
        ]),
      },
      gedSourceItem: {
        findMany: jest.fn().mockResolvedValue([
          {
            gedSourceItemId: BigInt(1),
            connectorId: 1,
            externalId: 'a',
            originUrl: null,
            originPath: 'a',
            name: 'a',
            mimeType: null,
            byteLength: null,
            originAuthor: null,
            originCreatedAt: null,
            originModifiedAt: null,
            contentHash: null,
            originAcl: null,
            state: 3,
            documentId: null,
            duplicateOfId: null,
            errorMessage: 'type de fichier non accepté (exe)',
            firstSeenAt: new Date('2026-11-01T00:00:00Z'),
            lastSeenAt: new Date('2026-11-02T00:00:00Z'),
          },
        ]),
        count: jest.fn().mockResolvedValue(1),
      },
    };
    return new ConnectorsService(
      prisma as never,
      { dataChange: jest.fn() } as never,
      new ConnectorRegistry(),
      { add: jest.fn() } as never,
      { env: {} },
    );
  }

  it.each([
    ['fr', 'fichier trop volumineux', 'quota atteint : reprise automatique dans 15 min', 'type de fichier non accepté (exe)'],
    ['en', 'file too large', 'quota reached: automatic resume in 15 min', 'file type not accepted (exe)'],
    ['es', 'archivo demasiado grande', 'cuota alcanzada: reanudación automática en 15 min', 'tipo de archivo no aceptado (exe)'],
  ] as const)('toView / toRunView / toItemView en %s', async (locale, view, run, item) => {
    const service = make();
    await runWithLocale(locale, async () => {
      expect((await service.get(1)).lastError).toBe(view);
      expect((await service.listRuns(1, {}))[0]!.errorMessage).toBe(run);
      expect((await service.listItems(1, {})).items[0]!.errorMessage).toBe(item);
    });
  });

  it('safeMessage : traduit puis masque les secrets, dans la langue de la requête', () => {
    const service = make() as unknown as {
      safeMessage(e: unknown, creds: Record<string, string>): string;
    };
    for (const locale of LOCALES) {
      const out = runWithLocale(locale, () =>
        service.safeMessage(new Error(`type de fichier non accepté (${PASSWORD})`), {
          password: PASSWORD,
        }),
      );
      expect(out).not.toContain(PASSWORD);
      expect(out).toContain('***');
    }
    expect(
      runWithLocale('en', () =>
        service.safeMessage(new Error(`type de fichier non accepté (${PASSWORD})`), { password: PASSWORD }),
      ),
    ).toBe('file type not accepted (***)');
    // La borne de longueur reste appliquée après traduction.
    const long = runWithLocale('en', () =>
      service.safeMessage(new Error('x'.repeat(2000)), {}),
    );
    expect(long).toHaveLength(500);
  });
});

describe('translateStoredConnectorError : vraies erreurs du paquet', () => {
  const errors: Array<[string, () => Error, Record<'en' | 'es' | 'ar', string>]> = [
    [
      'fichier trop volumineux (limite)',
      () => new ConnectorItemRejectedError('Fichier trop volumineux (limite {max} octets).', { max: 1000 }),
      {
        en: 'File too large (limit: 1000 bytes).',
        es: 'Archivo demasiado grande (límite: 1000 bytes).',
        ar: 'الملف كبير جدًا (الحدّ الأقصى: 1000 بايت).',
      },
    ],
    [
      'type de fichier non autorisé',
      () => new ConnectorItemRejectedError('Type de fichier non autorisé ({extension}).', { extension: 'exe' }),
      {
        en: 'File type not allowed (exe).',
        es: 'Tipo de archivo no permitido (exe).',
        ar: 'نوع الملف غير مسموح به (exe).',
      },
    ],
    [
      'authentification IMAP',
      () => new ConnectorAuthError('Authentification IMAP refusée : vérifiez le compte et le mot de passe.'),
      {
        en: 'IMAP authentication refused: check the account and password.',
        es: 'Autenticación IMAP rechazada: compruebe la cuenta y la contraseña.',
        ar: 'تم رفض مصادقة IMAP: تحقق من الحساب وكلمة المرور.',
      },
    ],
    [
      'erreur IMAP avec détail',
      () => new ConnectorQuotaError('Erreur IMAP : {detail}', undefined, { detail: 'timeout 30s' }),
      {
        en: 'IMAP error: timeout 30s',
        es: 'Error IMAP: timeout 30s',
        ar: 'خطأ IMAP: timeout 30s',
      },
    ],
    [
      'OAuthApiError avec fournisseur et statut',
      () => new OAuthApiError('Erreur {statut} de l’API {fournisseur}.', 404, undefined, { statut: 404, fournisseur: 'Google' }),
      {
        en: 'Google API error 404.',
        es: 'Error 404 de la API de Google.',
        ar: 'خطأ 404 من واجهة Google.',
      },
    ],
    [
      'OAuthApiError avec motif',
      () => new OAuthApiError('Erreur {statut} de l’API {fournisseur} ({motif}).', 403, 'x', { statut: 403, fournisseur: 'Microsoft', motif: 'forbidden' }),
      {
        en: 'Microsoft API error 403 (forbidden).',
        es: 'Error 403 de la API de Microsoft (forbidden).',
        ar: 'خطأ 403 من واجهة Microsoft (forbidden).',
      },
    ],
    [
      'OAuthHostError https obligatoire',
      () => new OAuthHostError('URL refusée pour {hote} : https obligatoire.', { hote: 'api.example.org' }),
      {
        en: 'URL refused for api.example.org: https required.',
        es: 'URL rechazada para api.example.org: se requiere https.',
        ar: 'تم رفض عنوان URL الخاص بـ api.example.org: يلزم استخدام https.',
      },
    ],
    [
      'OAuthHostError hôte et fournisseur',
      () => new OAuthHostError('Hôte non autorisé pour {fournisseur} : {hote}.', { fournisseur: 'Google', hote: 'evil.example' }),
      {
        en: 'Host not allowed for Google: evil.example.',
        es: 'Host no autorizado para Google: evil.example.',
        ar: 'المضيف غير مسموح به لـ Google: evil.example.',
      },
    ],
    [
      'SsrfError statique',
      () => new SsrfError('Serveur introuvable : vérifiez le nom saisi.'),
      {
        en: 'Server not found: check the name entered.',
        es: 'Servidor no encontrado: compruebe el nombre introducido.',
        ar: 'الخادم غير موجود: تحقق من الاسم المُدخل.',
      },
    ],
    [
      'ConnectorConfigError type inconnu',
      () => new ConnectorConfigError('Type de connecteur inconnu : « {type} ».', [], { type: 'zzz' }),
      {
        en: 'Unknown connector type: "zzz".',
        es: 'Tipo de conector desconocido: «zzz».',
        ar: 'نوع الموصّل غير معروف: «zzz».',
      },
    ],
    [
      'ConnectorConfigError mode non supporté (nom traduit)',
      () => new ConnectorConfigError('Le mode demandé n\'est pas supporté par le connecteur « {nom} ».', [], { nom: 'Dossier surveillé' }),
      {
        en: 'The requested mode is not supported by the connector "Watched folder".',
        es: 'El modo solicitado no es compatible con el conector «Carpeta vigilada».',
        ar: 'الوضع المطلوب غير مدعوم من الموصّل «مجلد مراقَب».',
      },
    ],
    [
      'ConnectorConfigError raison récursive',
      () => new ConnectorConfigError('Configuration refusée : {raison}', [], { raison: 'Dossier refusé.' }),
      {
        en: 'Configuration refused: Folder refused.',
        es: 'Configuración rechazada: Carpeta rechazada.',
        ar: 'تم رفض الإعدادات: تم رفض المجلد.',
      },
    ],
    [
      'problemes laissé brut',
      () => new ConnectorConfigError('Configuration du connecteur « {nom} » invalide : {problemes}', [], { nom: 'Microsoft SharePoint', problemes: 'host : Requis' }),
      {
        en: 'Invalid configuration of the connector "Microsoft SharePoint": host : Requis',
        es: 'Configuración no válida del conector «Microsoft SharePoint»: host : Requis',
        ar: 'إعدادات الموصّل «Microsoft SharePoint» غير صالحة: host : Requis',
      },
    ],
  ];

  it('nom de bibliothèque saisi : jamais traduit, même égal à une clé du dictionnaire', () => {
    const message = 'Bibliothèque « Dossier surveillé » introuvable sur le site SharePoint.';
    expect(tr('en', message)).toBe('Library "Dossier surveillé" not found on the SharePoint site.');
    expect(tr('es', message)).toBe('Biblioteca «Dossier surveillé» no encontrada en el sitio de SharePoint.');
  });

  it('entrée volumineuse : renvoyée telle quelle, rapidement', () => {
    const big = ('Configuration du connecteur « ' + 'a » invalide : ').repeat(6000).slice(0, 100_000);
    expect(big.length).toBe(100_000);
    const start = Date.now();
    const out = tr('en', big);
    expect(Date.now() - start).toBeLessThan(100);
    expect(out).toBe(big);
  });

  it.each(errors)('%s : fr identique, en/es/ar traduits', (_name, make, expected) => {
    const message = make().message;
    expect(tr('fr', message)).toBe(message);
    expect(tr('en', message)).toBe(expected.en);
    expect(tr('es', message)).toBe(expected.es);
    expect(tr('ar', message)).toBe(expected.ar);
  });

  it('une valeur de variable qui ressemble à un gabarit n’est pas ré-interprétée', () => {
    const message = new OAuthApiError('Erreur {statut} de l’API {fournisseur}.', 500, undefined, {
      statut: '{fournisseur}',
      fournisseur: '{statut}',
    }).message;
    expect(tr('en', message)).toBe('{statut} API error {fournisseur}.');
  });
});
