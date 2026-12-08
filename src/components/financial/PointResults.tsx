import { useCallback, useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Download, FileWarning, MapPin, RefreshCw, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { useNavigation } from '../../contexts/NavigationContext';
import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Card, CardContent } from '../ui/card';
import { Input } from '../ui/input';
import { Label } from '../ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '../ui/table';
import {
  POINT_PERIOD_LABELS,
  alertText,
  brl,
  pct,
  periodRange,
  sortRows,
  toCsv,
  type PointPeriod,
  type PointResults as PointResultsData,
  type PointSort,
} from '../../lib/pointResults';

function currentMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

const SORT_LABELS: Array<[PointSort, string]> = [
  ['result', 'Pior resultado primeiro'],
  ['revenue', 'Maior receita'],
  ['margin', 'Menor margem'],
  ['occupancy', 'Menor ocupação'],
  ['name', 'Nome'],
];

export function PointResults() {
  const navigate = useNavigation();
  const [month, setMonth] = useState(currentMonth());
  const [period, setPeriod] = useState<PointPeriod>('month');
  const [sort, setSort] = useState<PointSort>('result');
  const [search, setSearch] = useState('');
  const [data, setData] = useState<PointResultsData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const range = useMemo(() => periodRange(month, period), [month, period]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.get<PointResultsData>('/point-results', { params: range });
      setData(res.data);
    } catch (err: any) {
      const status = err?.response?.status;
      setError(
        status === 404
          ? 'Esta função ainda está sendo publicada. Tente de novo em alguns minutos.'
          : status === 403
            ? 'Só os perfis Administrativo e Financeiro veem o resultado por ponto.'
            : err?.response?.data?.message || 'Não foi possível calcular o resultado agora.',
      );
    } finally {
      setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    void load();
  }, [load]);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data?.rows ?? [];
    const filtered = q
      ? list.filter((r) => `${r.name} ${r.city ?? ''} ${r.state ?? ''}`.toLowerCase().includes(q))
      : list;
    return sortRows(filtered, sort);
  }, [data, search, sort]);

  const openPoint = (mediaPointId: string) => navigate(`/app/inventory?mediaPointId=${mediaPointId}`);

  const downloadCsv = () => {
    if (!data) return;
    const blob = new Blob([`﻿${toCsv(data)}`], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resultado-por-ponto-${data.from}${data.to !== data.from ? `-a-${data.to}` : ''}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Planilha baixada.');
  };

  const totals = data?.totals;

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="pt-6">
          <div className="flex flex-wrap items-end gap-4">
            <div className="space-y-1">
              <Label htmlFor="point-results-month">Até o mês</Label>
              <Input
                id="point-results-month"
                type="month"
                value={month}
                onChange={(e) => e.target.value && setMonth(e.target.value)}
                className="w-44"
              />
            </div>
            <div className="space-y-1">
              <Label>Período</Label>
              <Select value={period} onValueChange={(v) => setPeriod(v as PointPeriod)}>
                <SelectTrigger className="w-48">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {POINT_PERIOD_LABELS.map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Ordenar</Label>
              <Select value={sort} onValueChange={(v) => setSort(v as PointSort)}>
                <SelectTrigger className="w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SORT_LABELS.map(([value, label]) => (
                    <SelectItem key={value} value={value}>
                      {label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1 flex-1 min-w-[12rem]">
              <Label htmlFor="point-results-search">Buscar ponto</Label>
              <Input
                id="point-results-search"
                placeholder="Nome ou cidade"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => void load()} disabled={loading}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Atualizar
              </Button>
              <Button variant="outline" onClick={downloadCsv} disabled={!data || data.rows.length === 0}>
                <Download className="w-4 h-4 mr-2" />
                Planilha
              </Button>
            </div>
          </div>
          <p className="text-sm text-gray-500 mt-3">
            Receita = aluguel das propostas aprovadas (proporcional aos dias no período) + produção/instalação no mês em
            que a veiculação começa + outras receitas do caixa ligadas ao ponto. Custos = aluguel e taxa do proprietário
            (cadastro do ponto) + despesas do caixa ligadas ao ponto. Se o aluguel ou a taxa já foi lançado no caixa do
            ponto naquele mês, o valor do cadastro não entra de novo.
          </p>
        </CardContent>
      </Card>

      {error && (
        <Card>
          <CardContent className="pt-6 text-sm text-red-600 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            {error}
          </CardContent>
        </Card>
      )}

      {data && data.alerts.length > 0 && (
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-center gap-2 mb-3">
              <FileWarning className="w-5 h-5 text-amber-600" />
              <h3 className="text-gray-900">Contratos e alvarás para renovar</h3>
            </div>
            <ul className="space-y-2">
              {data.alerts.map((a) => (
                <li key={a.documentId} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span>
                    <span className="text-gray-900">{a.mediaPointName}</span>
                    <span className={a.status === 'EXPIRED' ? 'text-red-600' : 'text-amber-700'}>
                      {' '}
                      · {alertText(a)} ({new Date(a.expiresAt).toLocaleDateString('pt-BR', { timeZone: 'UTC' })})
                    </span>
                  </span>
                  <Button variant="ghost" size="sm" onClick={() => openPoint(a.mediaPointId)}>
                    Abrir ponto
                  </Button>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {totals && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 text-gray-600 text-sm">
                <TrendingUp className="w-4 h-4 text-green-600" /> Receita
              </div>
              <p className="text-2xl text-gray-900 mt-1">{brl(totals.revenue)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 text-gray-600 text-sm">
                <TrendingDown className="w-4 h-4 text-red-600" /> Custos
              </div>
              <p className="text-2xl text-gray-900 mt-1">{brl(totals.costs)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 text-gray-600 text-sm">
                <Wallet className="w-4 h-4" /> Resultado
              </div>
              <p className={`text-2xl mt-1 ${totals.result < 0 ? 'text-red-600' : 'text-gray-900'}`}>
                {brl(totals.result)}
              </p>
              <p className="text-xs text-gray-500">Margem {pct(totals.marginPct)}</p>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-6">
              <div className="flex items-center gap-2 text-gray-600 text-sm">
                <MapPin className="w-4 h-4" /> Pontos de atenção
              </div>
              <p className="text-2xl text-gray-900 mt-1">{totals.negativePoints}</p>
              <p className="text-xs text-gray-500">
                com prejuízo · {totals.idlePoints} sem nenhuma veiculação
              </p>
            </CardContent>
          </Card>
        </div>
      )}

      {data && (
        <Card>
          <CardContent className="pt-6">
            {rows.length === 0 ? (
              <p className="text-sm text-gray-500">Nenhum ponto encontrado.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Ponto</TableHead>
                      <TableHead className="text-right">Ocupação</TableHead>
                      <TableHead className="text-right">Receita</TableHead>
                      <TableHead className="text-right">Custos</TableHead>
                      <TableHead className="text-right">Resultado</TableHead>
                      <TableHead className="text-right">Margem</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((r) => (
                      <TableRow
                        key={r.mediaPointId}
                        className="cursor-pointer"
                        onClick={() => openPoint(r.mediaPointId)}
                      >
                        <TableCell>
                          <div className="text-gray-900">{r.name}</div>
                          <div className="text-xs text-gray-500">
                            {[r.city, r.state].filter(Boolean).join(' - ') || 'Sem cidade'} · {r.units} face
                            {r.units === 1 ? '' : 's'}
                            {r.documents === 0 && (
                              <Badge variant="outline" className="ml-2">
                                sem contrato anexado
                              </Badge>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-right">{pct(r.occupancyPct)}</TableCell>
                        <TableCell className="text-right">
                          <div>{brl(r.revenue.total)}</div>
                          {(r.revenue.upfront > 0 || r.revenue.other > 0) && (
                            <div className="text-xs text-gray-500">
                              aluguel {brl(r.revenue.rent)}
                              {r.revenue.upfront > 0 && ` · produção ${brl(r.revenue.upfront)}`}
                              {r.revenue.other > 0 && ` · outras ${brl(r.revenue.other)}`}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div>{brl(r.costs.total)}</div>
                          {r.costs.total > 0 && (
                            <div className="text-xs text-gray-500">
                              {[
                                r.costs.ownerRent > 0 && `proprietário ${brl(r.costs.ownerRent)}`,
                                r.costs.fees > 0 && `taxas ${brl(r.costs.fees)}`,
                                r.costs.cash > 0 && `caixa ${brl(r.costs.cash)}`,
                              ]
                                .filter(Boolean)
                                .join(' · ')}
                            </div>
                          )}
                        </TableCell>
                        <TableCell className={`text-right ${r.result < 0 ? 'text-red-600' : 'text-gray-900'}`}>
                          {brl(r.result)}
                        </TableCell>
                        <TableCell className={`text-right ${(r.marginPct ?? 0) < 0 ? 'text-red-600' : ''}`}>
                          {pct(r.marginPct)}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
