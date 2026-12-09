// Onda 4: LGPD (exportar/excluir dados) e página pública de status.

export const DELETE_ACCOUNT_WORD = 'EXCLUIR';
export const ANONYMIZE_CLIENT_WORD = 'ANONIMIZAR';

export function confirmationMatches(typed: string, word: string): boolean {
  return typed.trim().toUpperCase() === word;
}

/** Nome do arquivo baixado: dados-<rótulo>-AAAA-MM-DD.json, sem acentos nem espaços. */
export function exportFileName(label: string, now: Date = new Date()): string {
  const slug =
    label
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'titular';
  return `dados-${slug}-${now.toISOString().slice(0, 10)}.json`;
}

export function downloadJson(fileName: string, data: unknown): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Mensagem amigável para os erros conhecidos do servidor. */
export function privacyErrorMessage(err: unknown, fallback: string): string {
  const data = (err as { response?: { data?: { code?: string; message?: unknown } } })?.response?.data;
  const code = data?.code;
  if (code === 'INVALID_PASSWORD') return 'Senha incorreta.';
  if (code === 'LAST_ADMIN' || code === 'CLIENT_HAS_ACTIVE_CAMPAIGN' || code === 'CONFIRMATION_REQUIRED') {
    return typeof data?.message === 'string' ? data.message : fallback;
  }
  return fallback;
}

export type StatusLevel = 'operational' | 'degraded' | 'down';
export type PublicStatus = {
  status: StatusLevel;
  components: { api: StatusLevel; database: StatusLevel; automations: StatusLevel };
  checkedAt: string;
};

export const STATUS_COMPONENTS: Array<{ key: keyof PublicStatus['components']; label: string; hint: string }> = [
  { key: 'api', label: 'Painel e API', hint: 'Login, telas e links enviados aos clientes.' },
  { key: 'database', label: 'Banco de dados', hint: 'Onde ficam pontos, propostas e campanhas.' },
  { key: 'automations', label: 'Automações', hint: 'E-mails, avisos e rotinas agendadas.' },
];

export function statusLabel(level: StatusLevel | 'unreachable'): string {
  switch (level) {
    case 'operational':
      return 'Funcionando';
    case 'degraded':
      return 'Lento ou com atraso';
    case 'down':
      return 'Fora do ar';
    default:
      return 'Sem resposta';
  }
}

export function statusHeadline(level: StatusLevel | 'unreachable'): string {
  switch (level) {
    case 'operational':
      return 'Tudo funcionando';
    case 'degraded':
      return 'Funcionando com lentidão';
    case 'down':
      return 'Parte do sistema está fora do ar';
    default:
      return 'Não conseguimos falar com o servidor';
  }
}
