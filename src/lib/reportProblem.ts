export const REPORT_PROBLEM_EVENT = 'om:report-problem';

/** Abre a janela "Relatar problema" do painel. errorText: a mensagem da tela de erro, se houver. */
export function openReportProblem(errorText?: string) {
  window.dispatchEvent(new CustomEvent(REPORT_PROBLEM_EVENT, { detail: { errorText } }));
}

export function errorToText(error: unknown): string | undefined {
  if (!error) return undefined;
  return (error instanceof Error ? `${error.name}: ${error.message}` : String(error)).slice(0, 500);
}
