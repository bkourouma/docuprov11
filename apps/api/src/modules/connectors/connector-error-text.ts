import { CredentialsCryptoError, OAuthConfigError, OAuthFlowError } from '@archivage/connectors';
import { t } from '../../i18n';

/** Erreurs du paquet connecteurs qui portent un modèle de message traduisible. */
export type ConnectorTemplateError = CredentialsCryptoError | OAuthConfigError | OAuthFlowError;

export function isConnectorTemplateError(e: unknown): e is ConnectorTemplateError {
  return (
    e instanceof CredentialsCryptoError || e instanceof OAuthConfigError || e instanceof OAuthFlowError
  );
}

/**
 * Message d'une de ces erreurs, dans la langue de la requête (français par défaut, identique au
 * message d'origine). Les variables restent des valeurs brutes, non traduites.
 */
export function connectorErrorText(e: ConnectorTemplateError): string {
  return t(e.template, e.vars);
}
