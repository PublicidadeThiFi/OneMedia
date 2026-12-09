// Onda 6: API pública (chave por empresa) e webhooks.

export type ApiKeyRow = {
  id: string;
  name: string;
  prefix: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
  active: boolean;
};

export type WebhookEndpoint = {
  id: string;
  url: string;
  description: string | null;
  events: string[];
  active: boolean;
  lastDeliveryAt: string | null;
  lastStatus: string | null;
  createdAt: string;
};

export type WebhookDelivery = {
  id: string;
  endpointId: string;
  event: string;
  status: 'PENDING' | 'RETRYING' | 'DELIVERED' | 'FAILED' | 'SKIPPED' | string;
  attempts: number;
  responseStatus: number | null;
  error: string | null;
  deliveredAt: string | null;
  createdAt: string;
};

export const WEBHOOK_EVENT_LABELS: Record<string, string> = {
  'proposal.approved': 'Proposta aprovada',
  'proposal.rejected': 'Proposta recusada',
  'campaign.live': 'Campanha no ar (check-in confirmado)',
  'invoice.paid': 'Cobrança paga',
  'webhook.test': 'Teste',
};

export function eventLabel(event: string): string {
  return WEBHOOK_EVENT_LABELS[event] ?? event;
}

export function deliveryStatusLabel(d: Pick<WebhookDelivery, 'status' | 'responseStatus' | 'error'>): string {
  switch (d.status) {
    case 'DELIVERED':
      return `Entregue${d.responseStatus ? ` (${d.responseStatus})` : ''}`;
    case 'RETRYING':
      return `Nova tentativa em breve${d.error ? ` (${friendlyError(d.error)})` : ''}`;
    case 'FAILED':
      return `Falhou${d.error ? ` (${friendlyError(d.error)})` : ''}`;
    case 'SKIPPED':
      return 'Não enviado (webhook desligado ou apagado)';
    default:
      return 'Na fila';
  }
}

export function friendlyError(code: string): string {
  if (/^HTTP_\d+$/.test(code)) return `seu servidor respondeu ${code.slice(5)}`;
  if (code === 'WEBHOOK_TIMEOUT') return 'sem resposta em 10 s';
  if (code === 'WEBHOOK_TARGET_BLOCKED') return 'endereço interno recusado';
  if (code === 'ENOTFOUND') return 'domínio não encontrado';
  if (code === 'ECONNREFUSED') return 'conexão recusada';
  return code;
}

/** Mesmo critério do servidor, para avisar antes de enviar. */
export function webhookUrlHint(raw: string): string | null {
  const value = String(raw || '').trim();
  if (!value) return 'Informe o endereço.';
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return 'Endereço inválido.';
  }
  if (url.protocol !== 'https:') return 'Use um endereço https://.';
  if (url.username || url.password) return 'Não coloque usuário e senha no endereço.';
  const host = url.hostname.toLowerCase();
  if (host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) return 'Endereço interno não é permitido.';
  return null;
}

/** Base pública da API v1 a partir da base usada pelo painel (…/api). */
export function publicApiBase(panelBase: string | undefined): string {
  const base = String(panelBase || '').replace(/\/+$/, '');
  if (/^https?:\/\//i.test(base)) return `${base}/v1`;
  return 'https://api.onemediaap.com.br/api/v1';
}

export function curlExample(base: string): string {
  return `curl -H "X-API-Key: SUA_CHAVE" "${base}/media-points?limit=20"`;
}

export const SIGNATURE_EXAMPLE = `// Node.js: confira a assinatura antes de usar o evento
const crypto = require('crypto');
function valido(corpoBruto, cabecalho, segredo) {
  const partes = Object.fromEntries(cabecalho.split(',').map((p) => p.split('=')));
  const esperado = crypto.createHmac('sha256', segredo)
    .update(partes.t + '.' + corpoBruto).digest('hex');
  const recente = Math.abs(Date.now() / 1000 - Number(partes.t)) < 300;
  return recente && crypto.timingSafeEqual(Buffer.from(esperado), Buffer.from(partes.v1));
}`;
