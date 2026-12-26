import {
  type ArgumentsHost,
  BadRequestException,
  ConflictException,
  Global,
  Module,
  Controller,
  Get,
  type INestApplication,
  InternalServerErrorException,
  Post,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { I18nModule } from '../i18n/i18n.module';
import { PrismaService } from '../modules/prisma/prisma.service';
import { MenuPermissionGuard } from '../modules/auth/menu-permission.guard';
import { DefinitionsController } from '../modules/workflows/definitions.controller';
import { DefinitionsService } from '../modules/workflows/definitions.service';
import { runWithLocale } from '../i18n';
import { AllExceptionsFilter } from './all-exceptions.filter';
import { markLocalized } from './localized-error';

/** `I18nModule` attend `PrismaService` (langue des utilisateurs) : aucun accès à la base ici. */
@Global()
@Module({ providers: [{ provide: PrismaService, useValue: {} }], exports: [PrismaService] })
class FakePrismaModule {}

const ISSUES = [
  { code: 'NO_TERMINAL_STEP', message: 'Aucune étape finale.', stepKey: 'a', path: ['steps', 0] },
  { code: 'AUTHORING_TO_COMPLETE', message: 'Affectation à compléter à l’étape « b ».', stepKey: 'b' },
];

@Controller('probe')
class ProbeController {
  @Get('simple')
  simple(): never {
    throw new ConflictException('Déjà pris.');
  }

  @Get('code')
  withCode(): never {
    throw new ConflictException({ code: 'IDEMPOTENCY_CONFLICT', message: 'Clé déjà utilisée.' });
  }

  @Get('issues')
  withIssues(): never {
    throw new UnprocessableEntityException({ message: 'Refusé.', code: 'AUTHORING_INVALID', issues: ISSUES });
  }

  @Get('hostile')
  hostile(): never {
    const big = Array.from({ length: 500 }, (_, i) => ({ code: `C${i}`, message: 'x'.repeat(5000), nested: { a: { b: { c: { d: { e: { f: 1 } } } } } } }));
    const proto = JSON.parse('{"code":"X","message":"m","__proto__":{"polluted":true},"constructor":{"x":1}}') as Record<string, unknown>;
    throw new UnprocessableEntityException({ message: 'Refusé.', code: 'Z'.repeat(500), issues: [...big, proto] });
  }

  @Get('server')
  server(): never {
    throw new InternalServerErrorException({ message: 'Détail interne', code: 'DB_DOWN', issues: ISSUES });
  }

  @Get('boom')
  boom(): never {
    throw new Error('secret: stack interne');
  }

  @Get('t-simple')
  tSimple(): never {
    throw new ConflictException('Internal server error');
  }

  @Get('t-array')
  tArray(): never {
    throw new BadRequestException(['Internal server error', 'Texte inconnu', 'constructor']);
  }

  @Get('t-mixed')
  tMixed(): never {
    throw new BadRequestException({ message: ['Internal server error', 42, null] });
  }

  @Get('t-issues')
  tIssues(): never {
    throw new UnprocessableEntityException({
      message: 'Internal server error',
      code: 'X_CODE',
      issues: [{ code: 'A', message: 'Internal server error' }],
    });
  }

  @Get('t-proto')
  tProto(): never {
    throw new ConflictException('constructor');
  }

  @Get('t-server')
  tServer(): never {
    throw new InternalServerErrorException('Internal server error');
  }

  @Post('string')
  str(): never {
    throw new ConflictException({ message: ['a', 'b'] });
  }
}

describe('AllExceptionsFilter (HTTP réel)', () => {
  let app: INestApplication;
  let definitions: { publish: jest.Mock };

  beforeAll(async () => {
    definitions = { publish: jest.fn() };
    const moduleRef = await Test.createTestingModule({
      imports: [FakePrismaModule, I18nModule],
      controllers: [ProbeController, DefinitionsController],
      providers: [{ provide: DefinitionsService, useValue: definitions }],
    })
      .overrideGuard(MenuPermissionGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalFilters(new AllExceptionsFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('rétro-compatible : { code: statut numérique, message } sans champ en plus', async () => {
    const res = await request(app.getHttpServer()).get('/probe/simple').expect(409);
    expect(res.body).toEqual({ code: 409, message: 'Déjà pris.' });
  });

  it('code texte du moteur exposé dans errorCode, code reste numérique', async () => {
    const res = await request(app.getHttpServer()).get('/probe/code').expect(409);
    expect(res.body).toEqual({ code: 409, message: 'Clé déjà utilisée.', errorCode: 'IDEMPOTENCY_CONFLICT' });
  });

  it('issues conservées avec leur code texte', async () => {
    const res = await request(app.getHttpServer()).get('/probe/issues').expect(422);
    expect(res.body).toEqual({ code: 422, message: 'Refusé.', errorCode: 'AUTHORING_INVALID', issues: ISSUES });
  });

  it('message en tableau conservé tel quel', async () => {
    const res = await request(app.getHttpServer()).post('/probe/string').expect(409);
    expect(res.body).toEqual({ code: 409, message: ['a', 'b'] });
  });

  it('entrées hostiles : bornées, assainies, sans clé de prototype', async () => {
    const res = await request(app.getHttpServer()).get('/probe/hostile').expect(422);
    expect(res.body.code).toBe(422);
    expect(res.body.errorCode).toHaveLength(100);
    expect(res.body.issues.length).toBeLessThanOrEqual(200);
    expect(res.body.issues[0].message).toHaveLength(1000);
    expect(JSON.stringify(res.body)).not.toMatch(/polluted|"constructor"|__proto__/);
    expect(res.body.issues[0].nested.a.b.c.d.e).toBeNull(); // profondeur bornée
  });

  it('5xx : réponse générique, jamais de errorCode ni d’issues ni de stack', async () => {
    const a = await request(app.getHttpServer()).get('/probe/server').expect(500);
    expect(a.body.errorCode).toBeUndefined();
    expect(a.body.issues).toBeUndefined();
    const b = await request(app.getHttpServer()).get('/probe/boom').expect(500);
    expect(b.body).toEqual({ code: 500, message: 'Internal server error' });
    expect(JSON.stringify(b.body)).not.toMatch(/secret|stack/);
  });

  it('route de publication réelle : 422 avec la liste des problèmes de publication', async () => {
    definitions.publish.mockRejectedValueOnce(
      new UnprocessableEntityException({
        statusCode: 422,
        error: 'Unprocessable Entity',
        message: 'Le workflow ne peut pas être publié : corrigez les problèmes signalés.',
        issues: ISSUES,
      }),
    );
    const res = await request(app.getHttpServer()).post('/workflows/definitions/5/publish').expect(422);
    expect(res.body).toEqual({
      code: 422,
      message: 'Le workflow ne peut pas être publié : corrigez les problèmes signalés.',
      issues: ISSUES,
    });
  });

  describe('traduction du message selon Accept-Language', () => {
    const get = (path: string, lang?: string) => {
      const req = request(app.getHttpServer()).get(path);
      return lang ? req.set('Accept-Language', lang) : req;
    };

    it.each([
      ['en', 'Internal server error'],
      ['es', 'Error interno del servidor'],
      ['ar', 'خطأ داخلي في الخادم'],
    ])('message chaîne traduit en %s', async (lang, expected) => {
      const res = await get('/probe/t-simple', lang).expect(409);
      expect(res.body).toEqual({ code: 409, message: expected });
    });

    it('annonce la langue (Content-Language) seulement quand tout le message est traduit', async () => {
      expect((await get('/probe/t-simple', 'es').expect(409)).headers['content-language']).toBe('es');
      expect((await get('/probe/t-simple').expect(409)).headers['content-language']).toBeUndefined();
      expect((await get('/probe/t-array', 'es').expect(400)).headers['content-language']).toBeUndefined();
    });

    it('erreur marquée déjà traduite : Content-Language posé, marque absente du corps', () => {
      const headers: Record<string, string> = {};
      let body: unknown;
      const response = {
        setHeader: (name: string, value: string) => {
          headers[name] = value;
        },
        status: () => ({ json: (b: unknown) => (body = b) }),
      };
      const host = { switchToHttp: () => ({ getResponse: () => response }) } as unknown as ArgumentsHost;
      const error = markLocalized(new BadRequestException(['name: A required value is missing']));
      runWithLocale('en', () => new AllExceptionsFilter().catch(error, host));
      expect(headers['Content-Language']).toBe('en');
      expect(body).toEqual({ code: 400, message: ['name: A required value is missing'] });
    });

    it('message tableau : chaque chaîne traduite, inconnues et clé de prototype en repli', async () => {
      const res = await get('/probe/t-array', 'es').expect(400);
      expect(res.body.message).toEqual(['Error interno del servidor', 'Texte inconnu', 'constructor']);
    });

    it('éléments non chaînes laissés tels quels', async () => {
      const res = await get('/probe/t-mixed', 'es').expect(400);
      expect(res.body.message).toEqual(['Error interno del servidor', 42, null]);
    });

    it('clé de prototype : repli sans exception', async () => {
      const res = await get('/probe/t-proto', 'ar').expect(409);
      expect(res.body).toEqual({ code: 409, message: 'constructor' });
    });

    it('issues[].message et errorCode ne sont pas traduits', async () => {
      const res = await get('/probe/t-issues', 'es').expect(422);
      expect(res.body.message).toBe('Error interno del servidor');
      expect(res.body.errorCode).toBe('X_CODE');
      expect(res.body.issues).toEqual([{ code: 'A', message: 'Internal server error' }]);
    });

    it('sans en-tête ou langue non gérée : français inchangé', async () => {
      expect((await get('/probe/t-simple').expect(409)).body.message).toBe('Internal server error');
      expect((await get('/probe/simple', 'de-DE').expect(409)).body.message).toBe('Déjà pris.');
      expect((await get('/probe/t-simple', 'de-DE').expect(409)).body.message).toBe('Internal server error');
      expect((await get('/probe/simple', 'fr').expect(409)).body.message).toBe('Déjà pris.');
    });

    it('5xx : message générique traduit, détail interne jamais exposé', async () => {
      expect((await get('/probe/t-server', 'es').expect(500)).body).toEqual({
        code: 500,
        message: 'Error interno del servidor',
      });
      expect((await get('/probe/boom', 'ar').expect(500)).body).toEqual({
        code: 500,
        message: 'خطأ داخلي في الخادم',
      });
      expect((await get('/probe/server', 'en').expect(500)).body.message).toBe('Détail interne');
    });
  });
});
