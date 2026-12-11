/** Onda 3: e-mails automáticos ao cliente (configuração da empresa). */

export type BillingStep = 'before3' | 'dueToday' | 'after1' | 'after7';

export type ClientEmailSettings = {
  proposalApproved: boolean;
  campaignLive: boolean;
  checkingOnEnd: boolean;
  materialReminder: boolean;
  billing: Record<BillingStep, boolean>;
};

export const BILLING_STEP_LABELS: Array<[BillingStep, string]> = [
  ['before3', '3 dias antes do vencimento'],
  ['dueToday', 'No dia do vencimento'],
  ['after1', '1 dia depois do vencimento'],
  ['after7', '7 dias depois do vencimento'],
];

export function readClientEmailSettings(raw: any): ClientEmailSettings {
  const b = raw?.billing ?? {};
  return {
    proposalApproved: raw?.proposalApproved === true,
    campaignLive: raw?.campaignLive === true,
    checkingOnEnd: raw?.checkingOnEnd === true,
    materialReminder: raw?.materialReminder === true,
    billing: {
      before3: b.before3 === true,
      dueToday: b.dueToday === true,
      after1: b.after1 === true,
      after7: b.after7 === true,
    },
  };
}

export function countEnabled(s: ClientEmailSettings): number {
  return [s.proposalApproved, s.campaignLive, s.checkingOnEnd, s.materialReminder, ...Object.values(s.billing)].filter(Boolean).length;
}

/** Aceita e-mails separados por vírgula, ponto e vírgula ou espaço. null = algum inválido ou mais de 5. */
export function parseRecipients(text: string, max = 5): string[] | null {
  const out: string[] = [];
  for (const part of String(text || '').split(/[,;\s]+/)) {
    const e = part.trim().toLowerCase();
    if (!e) continue;
    if (!/^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i.test(e)) return null;
    if (!out.includes(e)) out.push(e);
  }
  return out.length > max ? null : out;
}

/** Situação dos envios (GET /client-emails/delivery). */
export type EmailDeliveryItem = {
  audience: 'CLIENT' | 'TEAM';
  kind: string;
  status: string;
  reason: string | null;
  createdAt: string;
};
export type EmailDelivery = { sending: boolean; provider: 'NONE' | 'SMTP' | 'SES'; recent: EmailDeliveryItem[] };

const KIND_LABELS: Record<string, string> = {
  PROPOSAL_APPROVED: 'Proposta aprovada',
  PROPOSAL_REJECTED: 'Proposta recusada',
  PROPOSAL_EXPIRING: 'Proposta perto de vencer',
  CAMPAIGN_LIVE: 'Campanha no ar',
  INVOICE_DUE_SOON: 'Fatura perto de vencer',
  INVOICE_OVERDUE: 'Fatura vencida',
  POINT_DOC_EXPIRING: 'Contrato/alvará vencendo',
  SCREEN_OFFLINE: 'Tela offline',
  CAMPAIGN_CHECKING: 'Checking final',
  CAMPAIGN_MATERIAL: 'Pedido de arte',
  INVOICE_before3: 'Lembrete: 3 dias antes',
  INVOICE_dueToday: 'Lembrete: dia do vencimento',
  INVOICE_after1: 'Lembrete: 1 dia depois',
  INVOICE_after7: 'Lembrete: 7 dias depois',
};

export function deliveryKindLabel(item: EmailDeliveryItem): string {
  const name = KIND_LABELS[item.kind] ?? item.kind;
  return `${name} · ${item.audience === 'CLIENT' ? 'para o cliente' : 'para a equipe'}`;
}

/** Texto curto do resultado de um envio. */
export function deliveryResult(item: EmailDeliveryItem): { text: string; ok: boolean | null } {
  if (item.status === 'PROCESSED') return { text: 'Enviado', ok: true };
  if (item.status === 'PENDING' || item.status === 'PROCESSING') return { text: 'Na fila', ok: null };
  if (item.reason === 'CLIENT_EMAIL_MISSING') return { text: 'Não enviado: o cliente não tem e-mail no cadastro', ok: false };
  if (item.reason === 'MAIL_NOT_CONFIGURED') return { text: 'Não enviado: o servidor não está configurado para enviar e-mails', ok: false };
  if (item.status === 'FAILED') return { text: 'Falhou, tentando de novo', ok: null };
  return { text: 'Não enviado', ok: false };
}
