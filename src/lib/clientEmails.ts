/** Onda 3: e-mails automáticos ao cliente (configuração da empresa). */

export type BillingStep = 'before3' | 'dueToday' | 'after1' | 'after7';

export type ClientEmailSettings = {
  proposalApproved: boolean;
  campaignLive: boolean;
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
    billing: {
      before3: b.before3 === true,
      dueToday: b.dueToday === true,
      after1: b.after1 === true,
      after7: b.after7 === true,
    },
  };
}

export function countEnabled(s: ClientEmailSettings): number {
  return [s.proposalApproved, s.campaignLive, ...Object.values(s.billing)].filter(Boolean).length;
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
