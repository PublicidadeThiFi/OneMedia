/** Guia de pendências do Marketplace: leva o usuário a cada dado que falta no ponto. */
export const MKT_FIX_KEY = 'onemedia:marketplace-fix';
export const MKT_FIX_EVENT = 'onemedia:marketplace-fix';

export type FixTarget = 'point' | 'units' | 'profile' | 'company';

export type FixStep = { label: string; target: FixTarget; hint: string };

export type FixSession = {
  pointId: string;
  pointName: string;
  steps: FixStep[];
  index: number;
};

export function fixStepFor(label: string): FixStep {
  const l = label.toLowerCase();
  if (l.includes('coordenada'))
    return { label, target: 'point', hint: 'No cadastro do ponto, preencha o endereço ou marque o local no mapa.' };
  if (l.includes('unidade') || l.includes('face'))
    return { label, target: 'units', hint: 'Em Faces do ponto, cadastre uma face ou deixe uma face como ativa.' };
  if (l.includes('preço') || l.includes('preco'))
    return { label, target: 'units', hint: 'Em Faces do ponto, informe o preço bisemanal de pelo menos uma face.' };
  if (l.includes('imagem'))
    return { label, target: 'point', hint: 'No cadastro do ponto, envie pelo menos uma foto.' };
  if (l.includes('descrição') || l.includes('descricao'))
    return { label, target: 'profile', hint: 'Preencha a descrição curta aqui na Gestão Marketplace (use "Usar sugestão").' };
  return { label, target: 'company', hint: 'O Marketplace da empresa precisa estar incluído no seu plano (Pro ou Scale) ou ligado pela OneMedia.' };
}

export function readFixSession(): FixSession | null {
  try {
    const raw = window.sessionStorage.getItem(MKT_FIX_KEY);
    return raw ? (JSON.parse(raw) as FixSession) : null;
  } catch {
    return null;
  }
}

export function writeFixSession(session: FixSession | null) {
  try {
    if (session) window.sessionStorage.setItem(MKT_FIX_KEY, JSON.stringify(session));
    else window.sessionStorage.removeItem(MKT_FIX_KEY);
  } catch {
    // ignore
  }
  window.dispatchEvent(new Event(MKT_FIX_EVENT));
}

/** Caminho para corrigir um passo. */
export function fixPath(session: FixSession, step: FixStep): string {
  if (step.target === 'point') return `/app/inventory?pointId=${encodeURIComponent(session.pointId)}`;
  if (step.target === 'units') return `/app/inventory?pointId=${encodeURIComponent(session.pointId)}&open=units`;
  return `/app/marketplace-management?pointId=${encodeURIComponent(session.pointId)}&q=${encodeURIComponent(session.pointName)}`;
}

/** Disparado pelo Inventário quando um ponto é salvo (o guia confere sozinho). */
export const MEDIA_POINT_SAVED_EVENT = 'onemedia:media-point-saved';

export function notifyMediaPointSaved(pointId: string) {
  window.dispatchEvent(new CustomEvent(MEDIA_POINT_SAVED_EVENT, { detail: { pointId } }));
}

/** Há um formulário (modal) aberto na tela? */
export function hasOpenDialog(): boolean {
  return Boolean(document.querySelector('[role="dialog"][data-state="open"]:not(.marketplace-fix-guide)'));
}
