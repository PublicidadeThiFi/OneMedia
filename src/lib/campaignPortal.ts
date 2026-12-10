/** Onda 4: portal da campanha v2 (link de acompanhamento). */

export type PortalRequest = {
  id: string;
  kind: 'ARTWORK' | 'RENEWAL';
  status: 'NEW' | 'APPROVED' | 'CHANGES' | 'DONE';
  senderName: string | null;
  senderContact?: string | null;
  message: string | null;
  fileName: string | null;
  fileUrl: string | null;
  fileMime?: string | null;
  fileBytes?: number | null;
  responseNote: string | null;
  respondedAt: string | null;
  createdAt: string;
};

export type PortalExtras = {
  documents: {
    proposal: { available: boolean; title: string | null };
    signature: { signerName: string; signedAt: string; verificationCode: string; verifyUrl: string } | null;
  };
  financial: null | {
    invoices: Array<{
      dueDate: string;
      amount: number;
      status: string;
      paidAt: string | null;
      /** Onda 4: PI, link de pagamento (Pix/boleto) e NFS-e autorizada. */
      piNumber?: string | null;
      paymentUrl?: string | null;
      nfse?: { number: string | null; pdfUrl: string | null; xmlUrl: string | null } | null;
    }>;
    total: number;
    paid: number;
    open: number;
  };
  requests: PortalRequest[];
};

export function requestStatusLabel(r: Pick<PortalRequest, 'kind' | 'status'>): string {
  if (r.kind === 'RENEWAL') return r.status === 'DONE' ? 'Respondido' : 'Aguardando a exibidora';
  if (r.status === 'APPROVED') return 'Arte aprovada';
  if (r.status === 'CHANGES') return 'Precisa de ajuste';
  return 'Aguardando a exibidora';
}

export function requestStatusTone(r: Pick<PortalRequest, 'kind' | 'status'>): 'green' | 'amber' | 'gray' {
  if (r.status === 'APPROVED' || r.status === 'DONE') return 'green';
  if (r.status === 'CHANGES') return 'amber';
  return 'gray';
}

export function invoiceStatusLabel(status: string, dueDate: string, now = new Date()): string {
  if (status === 'PAGA') return 'Paga';
  if (status === 'VENCIDA') return 'Vencida';
  const due = new Date(dueDate);
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  return due.getTime() < today.getTime() ? 'Vencida' : 'Em aberto';
}

export const ARTWORK_ACCEPT = 'image/jpeg,image/png,image/webp,application/pdf,video/mp4';
export const ARTWORK_MAX_BYTES = 50 * 1024 * 1024;

export function artworkProblem(file: File | null | undefined, name: string): string | null {
  if (!name.trim()) return 'Informe seu nome.';
  if (!file) return 'Escolha o arquivo da arte.';
  if (file.size > ARTWORK_MAX_BYTES) return 'O arquivo passa de 50 MB.';
  return null;
}

export function fileSize(bytes: number | null | undefined): string {
  const b = Number(bytes || 0);
  if (b >= 1024 * 1024) return `${(b / 1024 / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} MB`;
  if (b >= 1024) return `${Math.round(b / 1024)} KB`;
  return `${b} B`;
}
