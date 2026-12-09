// Onda 6: textos do sinal por Pix (sem dependências, testável no node).

export type DepositStatus = 'PENDING' | 'PAID' | 'EXPIRED' | 'CANCELED';

export interface PublicDeposit {
  id: string;
  status: DepositStatus;
  amount: number;
  percent: number;
  invoiceUrl: string | null;
  paidAt: string | null;
  createdAt: string;
  pix?: { payload: string | null; image: string | null; expiresAt: string | null };
}

export interface PublicDepositStatus {
  available: boolean;
  canPay?: boolean;
  percent?: number;
  amount?: number;
  deposit?: PublicDeposit | null;
}

export interface PaymentSettings {
  enabled: boolean;
  percent: number;
  walletId: string | null;
  walletMasked: string | null;
  providerReady: boolean;
  updatedAt: string | null;
}

export function brl(value: number): string {
  return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export const WALLET_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isWalletId(value: string): boolean {
  return WALLET_ID_PATTERN.test(String(value || '').trim());
}

/** Sinal sobre o total da proposta, como o servidor calcula. */
export function depositAmount(total: number, percent: number): number {
  return Math.round(((Number(total) || 0) * (Number(percent) || 0)) / 100 * 100) / 100;
}

export function depositHeadline(s: PublicDepositStatus, proposalStatus: string): string {
  if (!s.available) return '';
  const d = s.deposit;
  if (d?.status === 'PAID') return `Sinal de ${brl(d.amount)} pago. Obrigado!`;
  if (d?.status === 'PENDING') return `Pague o sinal de ${brl(d.amount)} pelo Pix abaixo.`;
  const value = `${s.percent ?? 0}% (${brl(s.amount ?? 0)})`;
  if (proposalStatus !== 'APROVADA') return `Ao aprovar a proposta, você pode pagar o sinal de ${value} por Pix.`;
  return `Proposta aprovada. Pague o sinal de ${value} por Pix para garantir a reserva.`;
}

export function depositStatusLabel(status: DepositStatus): string {
  switch (status) {
    case 'PAID':
      return 'Pago';
    case 'PENDING':
      return 'Aguardando Pix';
    case 'EXPIRED':
      return 'Pix vencido';
    default:
      return 'Cancelado';
  }
}
