import type { BillingInvoiceFiscal } from '../types';

/** Serviço que a empresa emite (Portal Nacional). O primeiro da lista é o padrão. */
export type FiscalServiceItem = {
  name: string;
  code: string;
  nbsCode: string | null;
  issRate: number;
};

/** Onda 4: configurações de NFS-e e da conta Asaas da empresa. */
export type FiscalSettings = {
  connected: boolean;
  apiKeyLast4: string | null;
  environment: 'production' | 'sandbox' | null;
  webhookRegistered: boolean;
  connectedAt: string | null;
  municipalServiceId: string | null;
  municipalServiceCode: string | null;
  municipalServiceName: string | null;
  nbsCode: string | null;
  federalServiceTaxCode: string | null;
  services: FiscalServiceItem[];
  serviceDescription: string;
  observations: string | null;
  issRate: number;
  retainIss: boolean;
  autoEmitOnPayment: boolean;
  pisRate: number;
  cofinsRate: number;
  csllRate: number;
  inssRate: number;
  irRate: number;
  readyToEmit: boolean;
  account: {
    ok: boolean;
    fiscalInfo: boolean | null;
    municipalInscription?: string | null;
    simplesNacional?: boolean | null;
    error?: string;
  } | null;
};

export type NfsePreview = {
  invoiceId: string;
  piNumber: string | null;
  serviceDescription: string;
  observations: string | null;
  value: number;
  effectiveDate: string;
  client: { name: string | null; document: string | null };
  services?: FiscalServiceItem[];
  service?: { code: string; name: string; nbsCode: string | null } | null;
  municipalServiceCode: string | null;
  municipalServiceName: string | null;
  taxes: { retainIss: boolean; iss: number; pis: number; cofins: number; csll: number; inss: number; ir: number };
  problems: string[];
  fiscal: BillingInvoiceFiscal | null;
};

const NFSE_LABELS: Record<string, string> = {
  REQUESTING: 'Enviando',
  SCHEDULED: 'Agendada',
  SYNCHRONIZED: 'Na prefeitura',
  AUTHORIZED: 'Emitida',
  PROCESSING_CANCELLATION: 'Cancelando',
  CANCELED: 'Cancelada',
  CANCELLATION_DENIED: 'Cancelamento negado',
  ERROR: 'Erro',
};

export function nfseLabel(status?: string | null): string | null {
  if (!status) return null;
  return NFSE_LABELS[status] ?? status;
}

export function nfseColor(status?: string | null): string {
  switch (status) {
    case 'AUTHORIZED':
      return 'bg-green-100 text-green-800';
    case 'ERROR':
    case 'CANCELLATION_DENIED':
      return 'bg-red-100 text-red-800';
    case 'CANCELED':
      return 'bg-gray-100 text-gray-700';
    default:
      return 'bg-blue-100 text-blue-800';
  }
}

/** Já existe nota válida ou a caminho: não oferece emitir de novo. */
export function nfseBlocksNew(status?: string | null): boolean {
  return !!status && ['REQUESTING', 'SCHEDULED', 'SYNCHRONIZED', 'AUTHORIZED', 'PROCESSING_CANCELLATION', 'CANCELLATION_DENIED'].includes(status);
}

export function chargeOpen(f?: BillingInvoiceFiscal | null): boolean {
  return !!f?.paymentId && f.paymentStatus !== 'DELETED';
}

export function chargeLabel(status?: string | null): string {
  switch (status) {
    case 'RECEIVED':
    case 'CONFIRMED':
    case 'RECEIVED_IN_CASH':
      return 'Paga no Asaas';
    case 'OVERDUE':
      return 'Vencida no Asaas';
    case 'DELETED':
      return 'Cobrança cancelada';
    case 'REFUNDED':
      return 'Estornada';
    default:
      return 'Cobrança enviada';
  }
}
