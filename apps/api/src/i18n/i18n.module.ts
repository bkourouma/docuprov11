import { Global, type MiddlewareConsumer, Module, type NestModule, RequestMethod } from '@nestjs/common';
import { LocaleMiddleware } from './locale.middleware';
import { UserLocaleService } from './user-locale.service';

/** Langue de la requête (middleware) et langue des utilisateurs (`UserLocaleService`). */
@Global()
@Module({
  providers: [UserLocaleService],
  exports: [UserLocaleService],
})
export class I18nModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(LocaleMiddleware).forRoutes({ path: '{*splat}', method: RequestMethod.ALL });
  }
}
