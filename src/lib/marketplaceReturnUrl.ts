import {
  appendInternalReturnUrl,
  currentInternalUrl,
  readInternalReturnUrl,
  safeInternalReturnUrl,
} from './internalReturnUrl';

export function safeMarketplaceReturnUrl(
  value: string | null | undefined,
  fallback = '/marketplace/solicitacoes',
) {
  return safeInternalReturnUrl(value, fallback);
}

export function readMarketplaceReturnUrl(fallback = '/marketplace/solicitacoes') {
  return readInternalReturnUrl(fallback);
}

export function currentMarketplaceReturnUrl(fallback = '/marketplace') {
  return currentInternalUrl(fallback);
}

export function buildMarketplaceLoginPath(returnUrl = currentMarketplaceReturnUrl('/marketplace')) {
  return appendInternalReturnUrl('/marketplace/entrar', returnUrl);
}

export function buildMarketplaceSignupPath(returnUrl = currentMarketplaceReturnUrl('/marketplace')) {
  return appendInternalReturnUrl('/marketplace/cadastro', returnUrl);
}
