/** Avisos do teste grátis de 14 dias: qual faixa aparece no topo do painel. */
export type TrialNotice = 'compare' | 'ending';

export function trialNoticeFor(daysLeft: number | null): TrialNotice | null {
  if (daysLeft === null || daysLeft <= 0 || daysLeft > 5) return null;
  return daysLeft <= 2 ? 'ending' : 'compare';
}

export function trialEndLabel(value: Date | string | null | undefined): string {
  const date = value ? new Date(value) : null;
  if (!date || Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', timeZone: 'America/Sao_Paulo' });
}

const key = (name: string, companyId?: string) => `onemedia.trial.${name}.${companyId ?? ''}`;

export function isTrialNoticeClosed(name: string, companyId?: string): boolean {
  try {
    return localStorage.getItem(key(name, companyId)) === '1';
  } catch {
    return false;
  }
}

export function closeTrialNotice(name: string, companyId?: string) {
  try {
    localStorage.setItem(key(name, companyId), '1');
  } catch {
    // Sem armazenamento, o aviso só volta a aparecer na próxima visita.
  }
}
