/** Recursos iguais em todos os planos; o que muda por plano são os limites (linhas de cada cartão). */
export const sharedFeatures = [
  'Mídia kit ao vivo',
  'Mapa interativo',
  'Propostas comerciais com aviso de leitura',
  'Inventário (simples e avançado)',
  'Reservas e campanhas',
  'Cobranças, fluxo de caixa e DRE por ponto',
  'Relatórios',
  'Assinatura digital nativa',
];

export const SHARED_FEATURES_TITLE = 'Tudo o que você precisa para operar:';

/** Texto da linha Marketplace no cartão do plano. */
export function marketplaceLabel(points: number | null | undefined): string {
  if (points === 0) return 'À parte: +25 pontos por R$ 49';
  if (points === null) return 'Incluído, sem limite';
  return `Incluído: ${points} pontos`;
}
