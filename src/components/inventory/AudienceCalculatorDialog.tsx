import { Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import {
  DEFAULT_OCCUPANCY,
  ROAD_TYPES,
  VEHICLE_SOURCES,
  VISIBILITY,
  estimateDaily,
  fetchCityPopulation,
  formatInt,
  vehiclesFor,
  type AudienceForm,
} from '../../lib/pointAudience';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '../ui/dialog';

const SELECT = 'w-full h-9 rounded-md border border-gray-200 bg-white px-3 text-sm';

/** Onda 5: calcula a audiência estimada do ponto e grava no servidor. */
export function AudienceCalculatorDialog({
  open,
  onOpenChange,
  mediaPointId,
  city,
  state,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  mediaPointId: string;
  city: string;
  state: string;
  onSaved: (dailyImpressions: number) => void;
}) {
  const [form, setForm] = useState<AudienceForm>({
    roadType: 'ARTERIAL',
    vehicleSource: 'TIPICO_VIA',
    vehiclesPerDay: '',
    occupancy: String(DEFAULT_OCCUPANCY).replace('.', ','),
    pedestriansPerDay: '',
    visibility: 'MEDIA',
  });
  const [population, setPopulation] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    apiClient
      .get<{ estimate: (Partial<AudienceForm> & { vehiclesPerDay?: number; occupancy?: number; pedestriansPerDay?: number; cityPopulation?: number | null }) | null }>(
        `/point-audience/${mediaPointId}`,
      )
      .then((res) => {
        const e = res.data?.estimate;
        if (!alive || !e) return;
        setForm((f) => ({
          ...f,
          roadType: (e.roadType as AudienceForm['roadType']) ?? f.roadType,
          vehicleSource: (e.vehicleSource as AudienceForm['vehicleSource']) ?? f.vehicleSource,
          vehiclesPerDay: e.vehicleSource && e.vehicleSource !== 'TIPICO_VIA' && e.vehiclesPerDay ? String(e.vehiclesPerDay) : '',
          occupancy: e.occupancy ? String(e.occupancy).replace('.', ',') : f.occupancy,
          pedestriansPerDay: e.pedestriansPerDay ? String(e.pedestriansPerDay) : '',
          visibility: (e.visibility as AudienceForm['visibility']) ?? f.visibility,
        }));
        if (e.cityPopulation) setPopulation(e.cityPopulation);
      })
      .catch(() => undefined);
    fetchCityPopulation(city, state)
      .then((n) => alive && n && setPopulation(n))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [open, mediaPointId, city, state]);

  const set = (patch: Partial<AudienceForm>) => setForm((f) => ({ ...f, ...patch }));
  const daily = estimateDaily(form);
  const typical = form.vehicleSource === 'TIPICO_VIA';

  const save = async () => {
    if (daily === null) {
      toast.error('Confira os números antes de salvar.');
      return;
    }
    setSaving(true);
    try {
      const res = await apiClient.put<{ dailyImpressions: number }>(`/point-audience/${mediaPointId}`, {
        roadType: form.roadType,
        vehicleSource: form.vehicleSource,
        vehiclesPerDay: vehiclesFor(form),
        occupancy: Number(form.occupancy.replace(',', '.')) || DEFAULT_OCCUPANCY,
        pedestriansPerDay: form.pedestriansPerDay.trim() ? Number(form.pedestriansPerDay.replace(/\./g, '')) : 0,
        visibility: form.visibility,
        cityPopulation: population,
        populationSource: population ? 'IBGE, Censo 2022' : null,
      });
      onSaved(res.data.dailyImpressions);
      toast.success('Audiência salva no ponto.');
      onOpenChange(false);
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      toast.error(typeof msg === 'string' ? msg : 'Não foi possível salvar. Tente de novo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(v) => !saving && onOpenChange(v)}>
      <DialogContent className="sm:max-w-lg" data-testid="audience-calculator">
        <DialogHeader icon={Users} iconTone="violet">
          <DialogTitle>Calcular audiência estimada</DialogTitle>
          <DialogDescription>
            Impactos por dia = (veículos por dia x pessoas por veículo + pedestres por dia) x visibilidade. Use a contagem
            do órgão de trânsito ou a sua, quando tiver.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <label className="block text-sm text-gray-700">
            Tipo de via
            <select className={SELECT} value={form.roadType} onChange={(e) => set({ roadType: e.target.value as AudienceForm['roadType'] })}>
              {ROAD_TYPES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label} (típico {formatInt(r.vehiclesPerDay)} veículos/dia)
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm text-gray-700">
            De onde vem o fluxo de veículos
            <select className={SELECT} value={form.vehicleSource} onChange={(e) => set({ vehicleSource: e.target.value as AudienceForm['vehicleSource'] })}>
              {VEHICLE_SOURCES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          {!typical && (
            <label className="block text-sm text-gray-700">
              Veículos por dia
              <Input inputMode="numeric" value={form.vehiclesPerDay} onChange={(e) => set({ vehiclesPerDay: e.target.value })} />
            </label>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm text-gray-700">
              Pessoas por veículo
              <Input inputMode="decimal" value={form.occupancy} onChange={(e) => set({ occupancy: e.target.value })} />
            </label>
            <label className="block text-sm text-gray-700">
              Pedestres por dia (opcional)
              <Input inputMode="numeric" value={form.pedestriansPerDay} onChange={(e) => set({ pedestriansPerDay: e.target.value })} />
            </label>
          </div>
          <label className="block text-sm text-gray-700">
            Visibilidade do ponto
            <select className={SELECT} value={form.visibility} onChange={(e) => set({ visibility: e.target.value as AudienceForm['visibility'] })}>
              {VISIBILITY.map((v) => (
                <option key={v.value} value={v.value}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>

          <div className="border border-gray-200 rounded-lg p-3 bg-gray-50" data-testid="audience-result">
            <div className="text-xs text-gray-500">Audiência estimada</div>
            <div className="text-lg font-semibold text-gray-900">
              {daily === null ? '—' : `${formatInt(daily)} impactos por dia`}
            </div>
            {daily !== null && <div className="text-xs text-gray-500">Cerca de {formatInt(daily * 30)} por mês.</div>}
            {population && (
              <div className="text-xs text-gray-500 mt-1">
                {city} tem {formatInt(population)} habitantes (IBGE, Censo 2022).
              </div>
            )}
            {typical && <div className="text-xs text-amber-700 mt-1">Valor típico da via. Troque pela contagem real quando tiver.</div>}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={saving}>
            Cancelar
          </Button>
          <Button onClick={() => void save()} disabled={saving || daily === null}>
            {saving ? 'Salvando…' : 'Usar este número'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
