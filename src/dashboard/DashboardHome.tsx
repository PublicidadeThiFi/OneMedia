import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  Globe,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  AlertTriangle,
  Banknote,
  Camera,
  CircleCheck,
  Clock,
  FileClock,
  FileText,
  MapPin,
  Megaphone,
  MonitorOff,
  MonitorPlay,
  Percent,
  Receipt,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { PageHeader } from '../components/om/PageHeader';
import type { StatTone } from '../components/om/StatCard';
import apiClient from '../lib/apiClient';
import { useAuth } from '../contexts/AuthContext';
import { useNavigation } from '../contexts/NavigationContext';
import { Card, CardContent } from '../components/ui/card';
import { Button } from '../components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { Checkbox } from '../components/ui/checkbox';
import { Dashboard } from './Dashboard';
import type { DashboardProps } from './types';
import type { TodaySection } from './TodayPanel';
import './dashboard-home.css';

type Metric = {
  key: string;
  label: string;
  value: number;
  format: 'brl' | 'int' | 'pct';
  previous: number | null;
  upIsGood: boolean;
  hint: string;
  path: string;
};
type HomeResponse = {
  generatedAt: string;
  defaults: string[];
  metrics: Metric[];
  chart: { title: string; format: 'brl' | 'int'; points: Array<{ label: string; value: number }> };
  upcoming: Array<{ id: string; name: string; client: string | null; kind: 'starts' | 'ends'; at: string; path: string }>;
};

const URGENT = new Set(['invoices_overdue', 'checkins_late', 'screens_offline']);

/** Ícone e cor de cada número e de cada pendência (só visual). */
const VISUAL: Record<string, [LucideIcon, StatTone]> = {
  revenue_month: [Banknote, 'green'],
  received_month: [Banknote, 'green'],
  receivables: [Wallet, 'blue'],
  overdue: [AlertTriangle, 'red'],
  payables: [Receipt, 'orange'],
  approved_proposals: [CircleCheck, 'green'],
  approval_rate: [Percent, 'violet'],
  open_proposals: [FileText, 'blue'],
  negotiation_value: [Banknote, 'violet'],
  occupancy: [MapPin, 'violet'],
  free_faces_next_month: [MapPin, 'cyan'],
  campaigns_live: [Megaphone, 'orange'],
  checkins_pending: [Camera, 'amber'],
  screens_online: [MonitorPlay, 'green'],
  screens_problem: [MonitorOff, 'red'],
  checkins_late: [Camera, 'red'],
  invoices_due_today: [Clock, 'amber'],
  invoices_overdue: [Receipt, 'red'],
  proposals_expiring: [FileClock, 'amber'],
  proposals_waiting: [FileClock, 'amber'],
  proposals_without_campaign: [Megaphone, 'blue'],
  screens_offline: [MonitorOff, 'red'],
};
function visualOf(key: string): [LucideIcon, StatTone] {
  return VISUAL[key] ?? [BarChart3, 'blue'];
}

function greeting(): string {
  const h = Number(new Date().toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' }));
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

export function formatMetric(value: number, format: Metric['format'], compact = false): string {
  if (format === 'pct') return `${Math.round(value)}%`;
  if (format === 'int') return Math.round(value).toLocaleString('pt-BR');
  if (compact && Math.abs(value) >= 10_000) {
    return value.toLocaleString('pt-BR', {
      style: 'currency',
      currency: 'BRL',
      notation: 'compact',
      maximumFractionDigits: 1,
    });
  }
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 });
}

/** Variação contra o mês anterior. null quando não há base para comparar. */
export function metricDelta(m: Pick<Metric, 'value' | 'previous' | 'format'>): { pct: number; up: boolean } | null {
  if (m.previous == null) return null;
  if (m.format === 'pct') {
    const diff = Math.round(m.value - m.previous);
    return { pct: diff, up: diff >= 0 };
  }
  if (m.previous === 0) return null;
  const pct = Math.round(((m.value - m.previous) / Math.abs(m.previous)) * 100);
  return { pct, up: pct >= 0 };
}

function storageKey(userId?: string) {
  return `onemedia:dashboard-home:metrics:${userId || 'anon'}`;
}

function MetricCard({ m, onOpen }: { m: Metric; onOpen: () => void }) {
  const delta = metricDelta(m);
  const good = delta ? delta.up === m.upIsGood || delta.pct === 0 : true;
  const [Icon, tone] = visualOf(m.key);
  return (
    <button
      type="button"
      onClick={onOpen}
      className="dh-metric"
    >
      <span className="om-stat-h">
        <span className={`om-ic om-ic--${tone}`}>
          <Icon className="om-ic-svg" />
        </span>
        <span className="om-stat-label">{m.label}</span>
      </span>
      <p className="dh-metric__value">
        {formatMetric(m.value, m.format, true)}
      </p>
      <div className="mt-2 flex items-center gap-2 text-xs">
        {delta ? (
          <span
            className={`dh-pill ${good ? 'dh-pill--good' : 'dh-pill--warn'}`}
          >
            {delta.up ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
            {m.format === 'pct' ? `${Math.abs(delta.pct)} p.p.` : `${Math.abs(delta.pct)}%`}
          </span>
        ) : null}
        <span className="text-gray-500 truncate">{delta ? 'vs. mês anterior' : m.hint}</span>
      </div>
    </button>
  );
}

function BarChart({ chart }: { chart: HomeResponse['chart'] }) {
  const max = Math.max(1, ...chart.points.map((p) => p.value));
  const total = chart.points.reduce((s, p) => s + p.value, 0);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-medium text-gray-900">{chart.title}</p>
        <p className="text-xs text-gray-500">Total {formatMetric(total, chart.format)}</p>
      </div>
      {total === 0 ? (
        <p className="mt-10 mb-10 text-center text-sm text-gray-500">Ainda sem movimento neste período.</p>
      ) : (
        <div className="dh-chart" role="img" aria-label={chart.title}>
          {chart.points.map((p, i) => (
            <div key={i} className="dh-chart__col">
              <div
                className={`dh-chart__bar ${i === chart.points.length - 1 ? 'dh-chart__bar--last' : ''}`}
                style={{ height: `${Math.max(2, (p.value / max) * 100)}%` }}
              />
              <span className="dh-chart__tip">
                {p.label}: {formatMetric(p.value, chart.format)}
              </span>
            </div>
          ))}
        </div>
      )}
      <div className="dh-chart__axis">
        <span>{chart.points[0]?.label}</span>
        <span>esta semana</span>
      </div>
    </div>
  );
}

/**
 * Dashboard "olhou, entendeu": 1) o que fazer agora, 2) quatro números do mês,
 * 3) um gráfico e o que vem por aí. A análise completa fica atrás de um botão.
 */
export function DashboardHome({ onNavigate }: DashboardProps) {
  const { user } = useAuth();
  const navigate = useNavigation();
  const [detailed, setDetailed] = useState(
    () => new URLSearchParams(window.location.search).get('view') === 'analise',
  );
  const [home, setHome] = useState<HomeResponse | null>(null);
  const [homeFailed, setHomeFailed] = useState(false);
  const [today, setToday] = useState<TodaySection[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [chosen, setChosen] = useState<string[] | null>(() => {
    try {
      const raw = localStorage.getItem(storageKey(user?.id));
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed) ? parsed.map(String) : null;
    } catch {
      return null;
    }
  });

  const load = useCallback(async () => {
    setLoading(true);
    setHomeFailed(false);
    // A faixa 1 aparece assim que chegar, sem esperar os números.
    apiClient
      .get<{ sections: TodaySection[] }>('/today')
      .then((r) => setToday(r.data.sections || []))
      .catch(() => setToday([]));
    try {
      const res = await apiClient.get<HomeResponse>('/dashboard/home');
      setHome(res.data);
    } catch {
      setHomeFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!detailed) void load();
  }, [detailed, load]);

  const setView = (analise: boolean) => {
    setDetailed(analise);
    const url = new URL(window.location.href);
    if (analise) url.searchParams.set('view', 'analise');
    else url.searchParams.delete('view');
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  };

  const visibleMetrics = useMemo(() => {
    if (!home) return [];
    const keys = (chosen || []).filter((k) => home.metrics.some((m) => m.key === k));
    const use = keys.length ? keys : home.defaults;
    return use
      .map((k) => home.metrics.find((m) => m.key === k))
      .filter((m): m is Metric => !!m)
      .slice(0, 4);
  }, [home, chosen]);

  const toggleMetric = (key: string) => {
    const current = visibleMetrics.map((m) => m.key);
    let next = current.includes(key) ? current.filter((k) => k !== key) : [...current, key];
    if (next.length > 4) next = next.slice(next.length - 4);
    if (next.length === 0) return;
    setChosen(next);
    try {
      localStorage.setItem(storageKey(user?.id), JSON.stringify(next));
    } catch {
      /* ignora */
    }
  };

  const resetMetrics = () => {
    setChosen(null);
    try {
      localStorage.removeItem(storageKey(user?.id));
    } catch {
      /* ignora */
    }
  };

  if (detailed) {
    return (
      <div>
        <div className="px-6 md:px-8 pt-6">
          <Button variant="ghost" size="sm" onClick={() => setView(false)}>
            ← Voltar para o resumo
          </Button>
        </div>
        <Dashboard onNavigate={onNavigate} />
      </div>
    );
  }

  const actions = (today || [])
    .filter((s) => s.count > 0)
    .sort((a, b) => Number(URGENT.has(b.key)) - Number(URGENT.has(a.key)))
    .slice(0, 5);
  const firstName = (user?.name || '').split(' ')[0];

  return (
    <div className="p-4 md:p-8 space-y-6" data-testid="dashboard-home">
      <PageHeader
        title={firstName ? `${greeting()}, ${firstName}` : 'Painel'}
        description={`${new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Sao_Paulo' })} · resumo do mês e o que pede sua atenção agora`}
        dataTour="dashboard-overview"
        actions={
          <div className="flex items-center gap-2 flex-wrap" data-tour="dashboard-sections">
            <Button variant="outline" onClick={() => setView(true)}>
              <BarChart3 className="w-4 h-4" /> Análise detalhada
            </Button>
            <Button variant="outline" onClick={() => onNavigate('mediakit')}>
              <Globe className="w-4 h-4" /> Mídia Kit
            </Button>
            <Button onClick={() => onNavigate('proposals')}>
              <Plus className="w-4 h-4" /> Nova proposta
            </Button>
          </div>
        }
      />

      {/* Faixa 1: o que fazer agora */}
      <section aria-labelledby="home-actions" data-tour="dashboard-actions">
        <h2 id="home-actions" className="sr-only">O que fazer agora</h2>
        {today === null ? (
          <div className="dh-actions">
            {[0, 1, 2].map((i) => (
              <div key={i} className="dh-skeleton" style={{ height: 96 }} />
            ))}
          </div>
        ) : actions.length === 0 ? (
          <Card className="border-green-100 bg-green-50">
            <CardContent className="py-4 flex items-center gap-2 text-sm text-green-800">
              <CheckCircle2 className="w-4 h-4" /> Tudo em dia. Nenhuma pendência agora.
            </CardContent>
          </Card>
        ) : (
          <div className="dh-actions">
            {actions.map((s) => {
              const urgent = URGENT.has(s.key);
              const first = s.items[0];
              const [Icon] = visualOf(s.key);
              return (
                <button
                  type="button"
                  key={s.key}
                  onClick={() => navigate(first?.path || '/app/dashboard')}
                  className={`dh-action ${urgent ? 'dh-action--urgent' : ''}`}
                >
                  <span className={`om-ic ${urgent ? 'om-ic--red' : 'om-ic--amber'}`}>
                    <Icon className="om-ic-svg" />
                  </span>
                  <span className="dh-action__txt">
                    <b>
                      {s.count} {s.title.toLowerCase()}
                    </b>
                    {first && <small>{first.title}</small>}
                  </span>
                  <span className="dh-action__go">
                    {s.actionLabel} <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Faixa 2: os números do mês */}
      <section aria-labelledby="home-numbers" className="space-y-3" data-tour="dashboard-kpis">
        <div className="flex items-center justify-between gap-2">
          <h2 id="home-numbers" className="text-sm font-medium text-gray-700">Números do mês</h2>
          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" onClick={() => void load()} disabled={loading} aria-label="Atualizar">
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </Button>
            {home && home.metrics.length > 4 && (
              <Popover>
                <PopoverTrigger asChild>
                  <Button variant="ghost" size="sm">
                    <SlidersHorizontal className="w-4 h-4 mr-1" /> Trocar números
                  </Button>
                </PopoverTrigger>
                <PopoverContent align="end" className="dh-picker">
                  <p className="text-sm font-medium text-gray-900 mb-2">Escolha até 4 números</p>
                  <div className="space-y-2 dh-picker__list">
                    {home.metrics.map((m) => {
                      const on = visibleMetrics.some((v) => v.key === m.key);
                      return (
                        <label key={m.key} className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
                          <Checkbox checked={on} onCheckedChange={() => toggleMetric(m.key)} />
                          {m.label}
                        </label>
                      );
                    })}
                  </div>
                  <button type="button" onClick={resetMetrics} className="mt-3 text-xs text-indigo-600 hover:underline">
                    Voltar ao padrão do meu perfil
                  </button>
                </PopoverContent>
              </Popover>
            )}
          </div>
        </div>
        {homeFailed ? (
          <Card>
            <CardContent className="py-4 text-sm text-gray-600 flex items-center justify-between gap-2 flex-wrap">
              Não foi possível carregar os números agora.
              <Button variant="outline" size="sm" onClick={() => void load()}>Tentar de novo</Button>
            </CardContent>
          </Card>
        ) : !home ? (
          <div className="dh-metrics">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="dh-skeleton" style={{ height: 112 }} />
            ))}
          </div>
        ) : visibleMetrics.length === 0 ? (
          <p className="text-sm text-gray-500">Seu acesso não inclui números deste resumo.</p>
        ) : (
          <div className="dh-metrics">
            {visibleMetrics.map((m) => (
              <MetricCard key={m.key} m={m} onOpen={() => navigate(m.path)} />
            ))}
          </div>
        )}
      </section>

      {/* Faixa 3: um gráfico e uma lista */}
      {home && (
        <section className="dh-bottom" data-tour="dashboard-reading">
          <Card className="dh-bottom__chart">
            <CardContent className="pt-5">
              <BarChart chart={home.chart} />
            </CardContent>
          </Card>
          <Card className="dh-bottom__list">
            <CardContent className="pt-5">
              <div className="flex items-center gap-2 mb-3">
                <CalendarClock className="w-4 h-4 text-gray-500" />
                <p className="text-sm font-medium text-gray-900">Próximos 7 dias</p>
              </div>
              {home.upcoming.length === 0 ? (
                <p className="text-sm text-gray-500">Nenhuma campanha começa ou termina nesta semana.</p>
              ) : (
                <ul className="dh-list">
                  {home.upcoming.map((c) => (
                    <li key={`${c.id}-${c.kind}`}>
                      <button
                        type="button"
                        onClick={() => navigate(c.path)}
                        className="w-full py-2 flex items-center justify-between gap-3 text-left hover:bg-gray-50 rounded"
                      >
                        <div className="min-w-0">
                          <p className="text-sm text-gray-900 truncate">{c.name}</p>
                          <p className="text-xs text-gray-500 truncate">{c.client || 'Cliente'}</p>
                        </div>
                        <span
                          className={`shrink-0 dh-pill ${c.kind === 'starts' ? 'dh-pill--good' : 'dh-pill--neutral'}`}
                        >
                          {c.kind === 'starts' ? 'Começa' : 'Termina'}{' '}
                          {new Date(c.at).toLocaleDateString('pt-BR', {
                            day: '2-digit',
                            month: '2-digit',
                            timeZone: 'America/Sao_Paulo',
                          })}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </section>
      )}
    </div>
  );
}
