import { useState } from 'react';
import { Loader2, LocateFixed, MapPin, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import { useCompany } from '../../contexts/CompanyContext';
import { UserRoleType } from '../../types';
import { geocodePlace, getCurrentPosition, osmEmbedUrl, reverseGeocode, savedMapDefault } from '../../lib/mapDefaults';
import { Card, CardContent } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Label } from '../ui/label';

const ZOOMS: Array<[number, string]> = [
  [6, 'Estado'],
  [10, 'Região'],
  [12, 'Cidade'],
  [14, 'Bairro'],
  [16, 'Rua'],
];

/** Onde os mapas do painel abrem (Mídia Map, cadastro de ponto, Mídia Kit sem pontos). */
export function MapDefaultCard() {
  const { user } = useAuth();
  const { company, updateCompanyData } = useCompany() as any;
  const canEdit = Boolean(user?.isSuperAdmin || (user?.roles ?? []).includes(UserRoleType.ADMINISTRATIVO));
  const saved = savedMapDefault(company);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<{ lat: number; lng: number; label: string } | null>(null);
  const [zoom, setZoom] = useState<number>(saved?.zoom ?? 12);
  const [busy, setBusy] = useState<'search' | 'gps' | 'save' | null>(null);

  const search = async () => {
    setBusy('search');
    const hit = await geocodePlace(query);
    setBusy(null);
    if (!hit) {
      toast.error('Não encontrei esse lugar. Tente "cidade, UF".');
      return;
    }
    setPicked(hit);
  };

  const useGps = async () => {
    setBusy('gps');
    try {
      const pos = await getCurrentPosition();
      const place = await reverseGeocode(pos.lat, pos.lng);
      setPicked({ ...pos, label: place ? `Perto de ${place}` : `Minha localização (${pos.lat.toFixed(4)}, ${pos.lng.toFixed(4)})` });
    } catch (err: any) {
      toast.error(err?.message || 'Não foi possível obter sua localização.');
    } finally {
      setBusy(null);
    }
  };

  const save = async (value: { lat: number; lng: number; label: string } | null) => {
    setBusy('save');
    try {
      await updateCompanyData(
        value
          ? { mapDefaultLat: value.lat, mapDefaultLng: value.lng, mapDefaultZoom: zoom, mapDefaultLabel: value.label }
          : { mapDefaultLat: null, mapDefaultLng: null, mapDefaultZoom: null, mapDefaultLabel: null },
      );
      setPicked(null);
      setQuery('');
      toast.success(value ? 'Local padrão do mapa salvo.' : 'O mapa volta a abrir na cidade do endereço da empresa.');
    } catch {
      toast.error('Não foi possível salvar agora.');
    } finally {
      setBusy(null);
    }
  };

  const zoomChanged = saved && zoom !== saved.zoom && !picked;

  return (
    <Card id="settings-map-default">
      <CardContent className="pt-6 space-y-4">
        <div className="flex items-center gap-2">
          <MapPin className="w-5 h-5 text-gray-500" />
          <div>
            <p className="text-sm font-medium text-gray-900">Local padrão do mapa</p>
            <p className="text-xs text-gray-500">
              Onde os mapas do painel abrem: Mídia Map, cadastro de ponto e Mídia Kit. Assim não precisa pedir a localização toda vez.
            </p>
          </div>
        </div>
        <p className="text-sm text-gray-700">
          Hoje:{' '}
          <strong>
            {saved
              ? company?.mapDefaultLabel || `${saved.lat.toFixed(4)}, ${saved.lng.toFixed(4)}`
              : company?.addressCity
                ? `cidade do endereço da empresa (${company.addressCity}${company.addressState ? `/${company.addressState}` : ''})`
                : 'Brasília (padrão)'}
          </strong>
        </p>
        {(picked || saved) && (
          <iframe
            title="Prévia do local padrão do mapa"
            className="map-default-preview"
            loading="lazy"
            src={osmEmbedUrl((picked ?? saved)!.lat, (picked ?? saved)!.lng, zoom)}
          />
        )}
        {canEdit && (
          <>
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-[220px] flex-1 space-y-1">
                <Label htmlFor="map-default-search">Procurar cidade ou endereço</Label>
                <Input
                  id="map-default-search"
                  placeholder="Ex.: Goiânia, GO"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && query.trim() && void search()}
                />
              </div>
              <Button variant="outline" disabled={!query.trim() || busy !== null} onClick={() => void search()}>
                {busy === 'search' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Search className="w-4 h-4 mr-2" />}Procurar
              </Button>
              <Button variant="outline" disabled={busy !== null} onClick={() => void useGps()}>
                {busy === 'gps' ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <LocateFixed className="w-4 h-4 mr-2" />}Usar minha localização
              </Button>
            </div>
            <div className="space-y-1">
              <Label htmlFor="map-default-zoom">Aproximação</Label>
              <select
                id="map-default-zoom"
                className="h-9 rounded-md border border-gray-300 bg-white px-2 text-sm"
                value={zoom}
                onChange={(e) => setZoom(Number(e.target.value))}
              >
                {ZOOMS.map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>
            {picked && (
              <div className="rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-900">
                Encontrado: <strong>{picked.label}</strong>. Confira no mapa abaixo e clique em "Salvar local padrão".
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={busy !== null || (!picked && !zoomChanged)}
                onClick={() => void save(picked ?? (saved ? { lat: saved.lat, lng: saved.lng, label: company?.mapDefaultLabel || '' } : null))}
              >
                {busy === 'save' && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Salvar local padrão
              </Button>
              {saved && (
                <Button variant="ghost" disabled={busy !== null} onClick={() => void save(null)}>
                  Voltar para a cidade do endereço
                </Button>
              )}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
