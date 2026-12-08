// Campanhas que ainda aguardam a montagem (check-in).
// Propostas com itens de data fixa, como as criadas a partir de um PI, geram a
// campanha como APROVADA em vez de EM_INSTALACAO. As duas aceitam o check-in.
const AWAITING_INSTALLATION = new Set(['EM_INSTALACAO', 'APROVADA', 'AGUARDANDO_MATERIAL']);

export function isAwaitingInstallation(status: unknown): boolean {
  return AWAITING_INSTALLATION.has(String(status ?? ''));
}
