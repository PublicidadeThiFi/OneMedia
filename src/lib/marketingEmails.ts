// Onda 5: e-mail marketing para a base de anunciantes.

export type AudienceStatus = 'LEAD' | 'PROSPECT' | 'CLIENTE' | 'INATIVO';
export const AUDIENCE_OPTIONS: Array<{ value: AudienceStatus; label: string }> = [
  { value: 'CLIENTE', label: 'Clientes' },
  { value: 'PROSPECT', label: 'Prospects' },
  { value: 'LEAD', label: 'Leads' },
  { value: 'INATIVO', label: 'Inativos' },
];

export type CampaignStats = { sent: number; failed: number; skipped: number; queued: number; opened: number; unsubscribed: number };
export type MarketingCampaign = {
  id: string;
  subject: string;
  title: string;
  body: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
  audience: { mode?: AudienceMode; statuses: AudienceStatus[]; clientIds?: string[]; segment?: string };
  status: 'DRAFT' | 'SENDING' | 'SENT' | string;
  recipientsTotal: number;
  queuedAt: string | null;
  createdAt: string;
  stats: CampaignStats;
};
export type AudiencePreview = {
  total: number;
  withoutEmail: number;
  unsubscribed: number;
  quota: { used: number; limit: number | null } | null;
};
export type Draft = {
  subject: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaUrl: string;
  statuses: AudienceStatus[];
  mode: AudienceMode;
  clientIds: string[];
  segment: string;
};

export type AudienceMode = 'STATUS' | 'PICK' | 'SEGMENT';

export type AudienceSegmentInfo = { code: string; label: string; description: string; count: number };

export const EMPTY_DRAFT: Draft = {
  subject: '',
  title: 'Olá, {{nome}}',
  body: '',
  ctaLabel: '',
  ctaUrl: '',
  statuses: ['CLIENTE'],
  mode: 'STATUS',
  clientIds: [],
  segment: '',
};

export function draftFrom(c: MarketingCampaign): Draft {
  return {
    subject: c.subject,
    title: c.title,
    body: c.body,
    ctaLabel: c.ctaLabel ?? '',
    ctaUrl: c.ctaUrl ?? '',
    statuses: c.audience?.statuses?.length ? c.audience.statuses : ['CLIENTE'],
    mode: (c.audience?.mode as AudienceMode) || 'STATUS',
    clientIds: c.audience?.clientIds ?? [],
    segment: c.audience?.segment ?? '',
  };
}

export function draftPayload(d: Draft) {
  return {
    subject: d.subject.trim(),
    title: d.title.trim(),
    body: d.body.trim(),
    ctaLabel: d.ctaLabel.trim() || null,
    ctaUrl: d.ctaUrl.trim() || null,
    audience:
      d.mode === 'PICK'
        ? { mode: 'PICK', statuses: [], clientIds: d.clientIds }
        : d.mode === 'SEGMENT'
          ? { mode: 'SEGMENT', statuses: [], segment: d.segment }
          : { mode: 'STATUS', statuses: d.statuses },
  };
}

/** Mesmas regras do servidor, para avisar antes de salvar. */
export function draftProblems(d: Draft): string[] {
  const problems: string[] = [];
  if (!d.subject.trim()) problems.push('Escreva o assunto.');
  if (!d.title.trim()) problems.push('Escreva o título.');
  if (!d.body.trim()) problems.push('Escreva o texto.');
  const label = d.ctaLabel.trim();
  const url = d.ctaUrl.trim();
  if (url && !/^https:\/\/\S+$/i.test(url)) problems.push('O link do botão precisa começar com https://.');
  if (!!label !== !!url) problems.push('Para o botão, preencha o texto e o link (ou deixe os dois vazios).');
  if (d.mode === 'STATUS' && !d.statuses.length) problems.push('Escolha pelo menos um público.');
  if (d.mode === 'PICK' && !d.clientIds.length) problems.push('Escolha pelo menos um contato.');
  if (d.mode === 'SEGMENT' && !d.segment) problems.push('Escolha um grupo de repescagem.');
  return problems;
}

export function personalize(value: string, name: string | null | undefined): string {
  const first = String(name ?? '').trim().split(/\s+/)[0] ?? '';
  if (first) return value.replace(/\{\{\s*nome\s*\}\}/gi, first);
  return value.replace(/[,\s]*\{\{\s*nome\s*\}\}/gi, '');
}

export function paragraphs(body: string): string[] {
  return body
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, ' ').trim())
    .filter(Boolean);
}

export function campaignStatusLabel(c: Pick<MarketingCampaign, 'status' | 'stats'>): string {
  if (c.status === 'DRAFT') return 'Rascunho';
  if (c.status === 'SENDING') return c.stats.queued > 0 ? `Enviando (${c.stats.queued} na fila)` : 'Enviando';
  if (c.status === 'SENT') return 'Enviada';
  return c.status;
}

export function rate(part: number, total: number): string {
  if (!total) return '0%';
  return `${Math.round((part / total) * 100)}%`;
}

export function marketingErrorMessage(err: unknown, fallback: string): string {
  const data = (err as { response?: { status?: number; data?: { code?: string; message?: unknown } } })?.response;
  const code = data?.data?.code;
  if (code === 'AUTOMATION_QUOTA_EXCEEDED' || code === 'MAIL_NOT_CONFIGURED' || code === 'EMPTY_AUDIENCE' || code === 'INVALID_DRAFT' || code === 'INVALID_EMAIL' || code === 'ALREADY_SENT' || code === 'AUDIENCE_TOO_LARGE') {
    return typeof data?.data?.message === 'string' ? data.data.message : fallback;
  }
  return fallback;
}
