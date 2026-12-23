const LABELS: Record<string, string> = {
  SENT: 'Enviada',
  REJECTED: 'Ajustes pedidos',
  APPROVED: 'Aprovada',
};

/** Situação de uma versão da proposta do Cardápio em português. */
export function menuQuoteStatusLabel(status?: string | null): string {
  const key = String(status || '').toUpperCase();
  return LABELS[key] || String(status || '—');
}
