/** Onda 4: resultado por ponto (receita x custos) e alertas de contrato/alvará. */

export type PointResultRow = {
  mediaPointId: string;
  name: string;
  type: string;
  city: string | null;
  state: string | null;
  units: number;
  occupancyPct: number | null;
  revenue: { rent: number; upfront: number; other: number; total: number };
  costs: { ownerRent: number; fees: number; cash: number; total: number };
  result: number;
  marginPct: number | null;
  documents: number;
};

export type PointResultAlert = {
  documentId: string;
  mediaPointId: string;
  mediaPointName: string;
  kind: 'CONTRATO' | 'ALVARA';
  fileName: string;
  expiresAt: string;
  daysLeft: number;
  status: 'EXPIRED' | 'EXPIRING';
};

export type PointResults = {
  from: string;
  to: string;
  days: number;
  totals: {
    revenue: number;
    costs: number;
    result: number;
    marginPct: number | null;
    negativePoints: number;
    idlePoints: number;
  };
  rows: PointResultRow[];
  alerts: PointResultAlert[];
};

export type PointPeriod = 'month' | 'quarter' | 'semester' | 'year';

export const POINT_PERIOD_LABELS: Array<[PointPeriod, string]> = [
  ['month', 'Mês'],
  ['quarter', 'Últimos 3 meses'],
  ['semester', 'Últimos 6 meses'],
  ['year', 'Últimos 12 meses'],
];

const SPAN: Record<PointPeriod, number> = { month: 1, quarter: 3, semester: 6, year: 12 };

/** Período terminando no mês escolhido (AAAA-MM). */
export function periodRange(endMonth: string, period: PointPeriod): { from: string; to: string } {
  const m = /^(\d{4})-(\d{2})$/.exec(endMonth);
  if (!m) return { from: endMonth, to: endMonth };
  const idx = Number(m[1]) * 12 + Number(m[2]) - 1 - (SPAN[period] - 1);
  const y = Math.floor(idx / 12);
  const mm = (idx % 12) + 1;
  return { from: `${y}-${String(mm).padStart(2, '0')}`, to: endMonth };
}

export function brl(value: number): string {
  return Number(value || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export function pct(value: number | null): string {
  if (value === null || value === undefined) return '—';
  return `${Number(value).toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;
}

export function alertText(a: PointResultAlert): string {
  const what = a.kind === 'ALVARA' ? 'Alvará' : 'Contrato';
  if (a.daysLeft < 0) {
    const d = -a.daysLeft;
    return `${what} vencido há ${d} dia${d === 1 ? '' : 's'}`;
  }
  if (a.daysLeft === 0) return `${what} vence hoje`;
  return `${what} vence em ${a.daysLeft} dia${a.daysLeft === 1 ? '' : 's'}`;
}

export type PointSort = 'result' | 'revenue' | 'margin' | 'occupancy' | 'name';

export function sortRows(rows: PointResultRow[], sort: PointSort): PointResultRow[] {
  const copy = [...rows];
  const num = (v: number | null) => (v === null ? -Infinity : v);
  copy.sort((a, b) => {
    switch (sort) {
      case 'revenue':
        return b.revenue.total - a.revenue.total;
      case 'margin':
        return num(a.marginPct) - num(b.marginPct);
      case 'occupancy':
        return num(a.occupancyPct) - num(b.occupancyPct);
      case 'name':
        return a.name.localeCompare(b.name, 'pt-BR');
      default:
        return a.result - b.result;
    }
  });
  return copy;
}

export function toCsv(data: PointResults): string {
  const head = [
    'Ponto', 'Cidade', 'UF', 'Faces', 'Ocupação %', 'Aluguel recebido', 'Produção', 'Outras receitas',
    'Receita total', 'Aluguel do proprietário', 'Taxas', 'Despesas do caixa', 'Custo total', 'Resultado', 'Margem %',
  ];
  const cell = (v: unknown) => {
    const s = String(v ?? '');
    return /[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const n = (v: number | null) => (v === null ? '' : String(v).replace('.', ','));
  const lines = data.rows.map((r) =>
    [
      r.name, r.city ?? '', r.state ?? '', r.units, n(r.occupancyPct), n(r.revenue.rent), n(r.revenue.upfront),
      n(r.revenue.other), n(r.revenue.total), n(r.costs.ownerRent), n(r.costs.fees), n(r.costs.cash),
      n(r.costs.total), n(r.result), n(r.marginPct),
    ].map(cell).join(';'),
  );
  return [head.join(';'), ...lines].join('\n');
}
