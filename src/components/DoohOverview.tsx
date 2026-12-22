import { useEffect, useState } from 'react';
import { AlertTriangle, BarChart3, CalendarClock, MonitorPlay, Plug, Upload } from 'lucide-react';
import { StatCard, StatGrid, type StatTone } from './om/StatCard';
import apiClient from '../lib/apiClient';
import { useAuth } from '../contexts/AuthContext';
import { useProductAccess } from '../contexts/ProductAccessContext';
import { DOOH_SECTION_PATHS } from '../lib/productNavigation';
import { parseOperationalScreenPage, type OperationalScreen } from '../lib/doohOperationalScreenContract';
import { doohReportParams, parseDoohReportSummary } from '../lib/doohReportsContract';
import { doohOverviewHeadline, screenNeedsAttention, summarizeDoohScreens, type DoohScreensOverview } from '../lib/doohScreenDiagnosticContract';

type NextStep = { text: string; hint: string; label: string; href: string } | null;
type Numbers = { screens: DoohScreensOverview | null; plays: number | null; checkedAt: string; next: NextStep };

// DOOH clareza: uma frase com a próxima coisa a fazer, na ordem em que a pessoa precisa dela.
function nextStepFor(items: OperationalScreen[]): NextStep {
  const screens = DOOH_SECTION_PATHS.screens;
  if (items.length === 0) return { text: 'Você ainda não tem telas.', hint: 'Comece cadastrando a primeira tela.', label: 'Adicionar tela', href: `${screens}?ux=connect` };
  const attention = items.find(screenNeedsAttention);
  if (attention && attention.status !== 'WAITING_FOR_PROGRAMMING' && attention.status !== 'WAITING_FOR_PLAYER') return { text: `A tela “${attention.name}” precisa de atenção.`, hint: 'Veja o que fazer no cartão da tela.', label: 'Ver como resolver', href: screens };
  const empty = items.find(item => item.status === 'WAITING_FOR_PROGRAMMING');
  if (empty) return { text: `A tela “${empty.name}” ainda não tem conteúdo.`, hint: 'Escolha o que ela vai exibir.', label: 'Escolher conteúdo', href: screens };
  const noDevice = items.find(item => item.status === 'WAITING_FOR_PLAYER');
  if (noDevice) return { text: `A tela “${noDevice.name}” ainda não tem aparelho.`, hint: 'Conecte o aparelho com o código que aparece no Player.', label: 'Conectar aparelho', href: screens };
  return null;
}

/** F11d — home summary: how many screens are showing, which need attention, plays today. Read-only. */
export function DoohOverview() {
  const { user } = useAuth();
  const { snapshot } = useProductAccess();
  const companyId = user?.companyId ?? '';
  const roles = user?.roles ?? [];
  const allowed = !!companyId && snapshot?.companyId === companyId && !!snapshot?.modules.DOOH.granted &&
    snapshot.modules.DOOH.accessMode !== 'NONE' && roles.some(r => r === 'ADMINISTRATIVO' || r === 'TI');
  const writable = allowed && snapshot?.modules.DOOH.accessMode === 'FULL';
  const [data, setData] = useState<Numbers | null>(null);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (!allowed) return;
    const timer = window.setInterval(() => { if (!document.hidden) setTick(v => v + 1); }, 30000);
    return () => window.clearInterval(timer);
  }, [allowed]);
  useEffect(() => {
    if (!allowed) return;
    const controller = new AbortController();
    void Promise.allSettled([
      apiClient.get<unknown>('/dooh/operational-screens', { params: { page: 1, pageSize: 100 }, signal: controller.signal }),
      apiClient.get<unknown>('/dooh/reports/summary', { params: doohReportParams('today', 'PLAYER'), signal: controller.signal }),
    ]).then(([screens, report]) => {
      if (controller.signal.aborted) return;
      const page = screens.status === 'fulfilled' ? parseOperationalScreenPage(screens.value.data) : null;
      const summary = report.status === 'fulfilled' ? parseDoohReportSummary(report.value.data, companyId, 'PLAYER') : null;
      setData({ screens: page ? summarizeDoohScreens(page.items) : null, plays: summary ? summary.total : null,
        checkedAt: new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), next: page ? nextStepFor(page.items) : null });
    });
    return () => controller.abort();
  }, [allowed, companyId, tick]);
  if (!allowed) return null;
  const s = data?.screens;
  const tiles = [
    { label: 'Em exibição agora', value: s ? `${s.playing} de ${s.total}` : '—', tone: 'green' as StatTone, icon: MonitorPlay },
    { label: 'Precisam de atenção', value: s ? String(s.attention) : '—', tone: (s && s.attention > 0 ? 'amber' : 'gray') as StatTone, icon: AlertTriangle },
    { label: 'Exibições hoje', value: data?.plays === null || data?.plays === undefined ? '—' : data.plays.toLocaleString('pt-BR'), tone: 'blue' as StatTone, icon: BarChart3 },
  ];
  const actions = [
    { label: 'Conectar uma tela', href: `${DOOH_SECTION_PATHS.screens}?ux=connect`, icon: Plug },
    { label: 'Enviar mídia', href: DOOH_SECTION_PATHS.library, icon: Upload },
    { label: 'Programar conteúdo', href: DOOH_SECTION_PATHS.scheduling, icon: CalendarClock },
    { label: 'Ver relatórios', href: DOOH_SECTION_PATHS.reports, icon: BarChart3 },
  ];
  return <section aria-label="Resumo das telas" className="space-y-4">
    {writable && data?.next && <div className="om-dnext" role="status">
      <p className="om-dnext-text"><strong>Próximo passo:</strong> {data.next.text}<small>{data.next.hint}</small></p>
      <a href={data.next.href} className="om-dnext-btn">{data.next.label}</a>
    </div>}
    <div className="flex flex-wrap items-baseline justify-between gap-2">
      <h2 className="text-lg font-bold text-gray-900">{s ? doohOverviewHeadline(s) : 'Consultando suas telas…'}</h2>
      {data && <p className="text-xs text-gray-500">Atualizado às {data.checkedAt}</p>}
    </div>
    <StatGrid cols={3}>
      {tiles.map(t => <StatCard key={t.label} icon={t.icon} label={t.label} value={t.value} tone={t.tone} />)}
    </StatGrid>
    {writable && <nav aria-label="Atalhos" className="flex flex-wrap gap-2">
      {actions.map(a => { const Icon = a.icon; return <a key={a.label} href={a.href} className="om-dooh-act"><Icon className="om-dooh-act-ic" aria-hidden="true" />{a.label}</a>; })}
    </nav>}
  </section>;
}
