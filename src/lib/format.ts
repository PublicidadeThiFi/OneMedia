import apiClient from './apiClient';

/** Onda 6 (preparação): idioma, moeda e fuso da empresa. Padrão Brasil até a empresa carregar. */
export type RegionalFormat = { locale: string; currency: string; timeZone: string };
const DEFAULT_REGIONAL: RegionalFormat = { locale: 'pt-BR', currency: 'BRL', timeZone: 'America/Sao_Paulo' };
let regional: RegionalFormat = { ...DEFAULT_REGIONAL };

export function setRegionalFormat(value?: Partial<RegionalFormat> | null) {
  regional = {
    locale: value?.locale || DEFAULT_REGIONAL.locale,
    currency: value?.currency || DEFAULT_REGIONAL.currency,
    timeZone: value?.timeZone || DEFAULT_REGIONAL.timeZone,
  };
}

export function getRegionalFormat(): RegionalFormat {
  return regional;
}

export function safeDate(value?: unknown): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const d = value instanceof Date ? value : new Date(value as any);
  if (Number.isNaN(d.getTime())) return null;
  return d;
}

export function formatDateBR(value?: unknown, fallback: string = '-') {
  const d = safeDate(value);
  if (!d) return fallback;
  return d.toLocaleDateString(regional.locale);
}

export function formatDateTimeBR(value?: unknown, fallback: string = '-') {
  const d = safeDate(value);
  if (!d) return fallback;
  return d.toLocaleString(regional.locale, { timeZone: regional.timeZone });
}

export function formatBRL(value?: unknown, fallback: string = 'R$ 0,00') {
  const n =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number(value)
        : typeof (value as any)?.toNumber === 'function'
          ? (value as any).toNumber()
          : Number(value);

  if (!Number.isFinite(n)) return fallback;

  // Padroniza para 2 casas decimais (moeda) antes de formatar.
  // Evita diferenças visuais por imprecisão de ponto flutuante (ex.: 4887.4999999).
  const rounded = Math.round(n * 100) / 100;

  return new Intl.NumberFormat(regional.locale, {
    style: 'currency',
    currency: regional.currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rounded);
}

/** Dinheiro na moeda da empresa (sem fallback de texto). Use nos painéis internos. */
export function formatMoney(value: unknown, opts: { maximumFractionDigits?: number } = {}): string {
  const n = Number((value as any)?.toNumber ? (value as any).toNumber() : value);
  return new Intl.NumberFormat(regional.locale, {
    style: 'currency',
    currency: regional.currency,
    ...(opts.maximumFractionDigits !== undefined ? { minimumFractionDigits: 0, maximumFractionDigits: opts.maximumFractionDigits } : {}),
  }).format(Number.isFinite(n) ? n : 0);
}

export function formatBRLFromCents(cents?: unknown, fallback: string = 'R$ 0,00') {
  const n =
    typeof cents === 'number'
      ? cents
      : typeof cents === 'string'
        ? Number(cents)
        : typeof (cents as any)?.toNumber === 'function'
          ? (cents as any).toNumber()
          : Number(cents);

  if (!Number.isFinite(n)) return fallback;
  return formatBRL(n / 100, fallback);
}

/**
 * Normaliza URLs de uploads para abrir em nova aba.
 * - Se já for URL absoluta, retorna como está.
 * - Se for /uploads/..., mantém assim quando a API é relativa (/api).
 * - Se a API tiver base URL absoluta (http://.../api), prefixa a origem.
 */
export function resolveUploadsUrl(url?: string | null): string | null {
  if (!url) return null;

  const raw = String(url).trim();
  if (!raw) return null;

  // Mantém URLs absolutas (CDN, etc.), blob e data URLs
  if (/^(https?:)?\/\//i.test(raw) || raw.startsWith('blob:') || raw.startsWith('data:')) return raw;

  let normalized = raw;

  // valores antigos podem ter sido salvos como "uploads/..." (sem a barra inicial)
  if (normalized.startsWith('uploads/')) normalized = `/${normalized}`;

  // se vier com domínio/host completo, cortamos para começar em "/uploads/..."
  const uploadsIndex = normalized.indexOf('/uploads/');
  if (uploadsIndex >= 0) {
    normalized = normalized.slice(uploadsIndex);
  } else if (normalized.startsWith('/uploads/')) {
    // ok
  } else if (!normalized.startsWith('/')) {
    // key do bucket (ex: "media-points/..." )
    normalized = `/uploads/${normalized.replace(/^\/+/, '')}`;
  } else {
    // Caminhos absolutos do app (ex: /images/...) não devem ser alterados.
    // Só tratamos como uploads quando o caminho se parece com key do bucket.
    const cleaned = normalized.replace(/^\/+/, '');
    const looksLikeUploadKey =
      cleaned.startsWith('media-points/') ||
      cleaned.startsWith('media-units/') ||
      cleaned.startsWith('companies/') ||
      cleaned.startsWith('owner-companies/') ||
      cleaned.startsWith('users/') ||
      cleaned.startsWith('news/');

    if (!looksLikeUploadKey) return normalized;
    normalized = `/uploads/${cleaned}`;
  }

  const base = String((apiClient.defaults as any)?.baseURL ?? '');
  // Base relativa: /api (Vercel rewrites / reverse proxy)
  if (!base || base.startsWith('/')) return normalized;

  // Base absoluta: https://host/api -> origin https://host
  const origin = base.replace(/\/?api\/?$/, '');
  const originNormalized = origin.endsWith('/') ? origin.slice(0, -1) : origin;
  return `${originNormalized}${normalized}`;
}
