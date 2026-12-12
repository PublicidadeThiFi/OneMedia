/** Origem do cliente: códigos gravados pelo sistema viram nomes legíveis; texto livre fica como está. */
const ORIGIN_LABELS: Record<string, string> = {
  MIDIA_KIT: 'Mídia Kit',
  MEDIA_KIT: 'Mídia Kit',
  MARKETPLACE: 'Marketplace',
  REVENDA: 'Revenda',
  RESELLER: 'Revenda',
  CARDAPIO: 'Cardápio',
  MENU: 'Cardápio',
  SITE: 'Site',
  INDICACAO: 'Indicação',
  IMPORT: 'Importação',
  IMPORTACAO: 'Importação',
  ASSISTANT: 'Assistente',
  ASSISTENTE: 'Assistente',
  PI: 'Pedido de inserção (PI)',
};

export function clientOriginLabel(origin?: string | null): string {
  const raw = String(origin || '').trim();
  if (!raw) return '';
  return ORIGIN_LABELS[raw.toUpperCase()] || raw;
}
