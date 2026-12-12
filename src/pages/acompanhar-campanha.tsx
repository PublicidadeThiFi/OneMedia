import { useEffect, useMemo, useState } from 'react';
import { CalendarDays, Camera, CheckCircle2, Clock, FileDown, Loader2, MapPin } from 'lucide-react';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { publicApiClient } from '../lib/apiClient';
import { PublicPortalSections } from '../components/campaign-portal/PublicPortalSections';
import { resolveUploadsUrl } from '../lib/format';
import { describeDistance, describeProofSource } from '../lib/campaignProofs';

// Onda 2: link de acompanhamento da campanha (portal v1), aberto sem login pela agência ou o anunciante.

type Face = {
  key: string;
  pointName: string | null;
  faceLabel: string | null;
  type: string | null;
  subcategory: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  latitude: number | null;
  longitude: number | null;
  widthM: number | null;
  heightM: number | null;
  startDate: string | null;
  endDate: string | null;
  referenceImageUrl: string | null;
  installationPhotoUrl: string | null;
  installationPhotoAt: string | null;
  proofs?: Array<{
    photoUrl: string | null;
    takenAt: string | null;
    takenAtSource: string | null;
    locationSource: string | null;
    distanceM: number | null;
    note: string | null;
  }>;
};

type Progress = {
  exhibitor: { name: string | null; logoUrl: string | null; primaryColor: string | null; site: string | null; email: string | null; phone: string | null };
  campaign: { name: string; status: string; startDate: string; endDate: string; checkInAt: string | null; clientName: string | null };
  summary: { faces: number; installed: number; proofPhotos?: number; cities: string[] };
  faces: Face[];
  generatedAt: string;
};

const markerIcon = new L.Icon({
  iconRetinaUrl: new URL('leaflet/dist/images/marker-icon-2x.png', import.meta.url).href,
  iconUrl: new URL('leaflet/dist/images/marker-icon.png', import.meta.url).href,
  shadowUrl: new URL('leaflet/dist/images/marker-shadow.png', import.meta.url).href,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
});

const STATUS: Record<string, string> = {
  RASCUNHO: 'Em preparação',
  // Aprovada = aguardando a instalação (igual ao painel).
  APROVADA: 'Em instalação',
  AGUARDANDO_MATERIAL: 'Aguardando material',
  EM_INSTALACAO: 'Em instalação',
  ATIVA: 'No ar',
  EM_VEICULACAO: 'No ar',
  FINALIZADA: 'Encerrada',
  CANCELADA: 'Cancelada',
};

// Datas da campanha são dias (meia-noite UTC): mostrar sem fuso.
const day = (v: string | null) => {
  if (!v) return '-';
  const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : '-';
};
const faceText = (label: string | null) => (!label ? '' : /^face\b/i.test(label) ? ` · ${label}` : ` · face ${label}`);
// "PAINEL_LED" -> "Painel LED" (códigos antigos de subcategoria).
const prettyCategory = (v: string | null) => {
  if (!v) return null;
  if (!/^[A-Z0-9_]+$/.test(v)) return v;
  return v
    .split('_')
    .filter(Boolean)
    .map((w) => (w.length <= 3 ? w : w.charAt(0) + w.slice(1).toLowerCase()))
    .join(' ');
};
const when = (v: string | null) =>
  v ? new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

function useToken() {
  return useMemo(() => {
    const m = window.location.pathname.match(/^\/acompanhar\/([^/]+)/);
    return m ? decodeURIComponent(m[1]) : '';
  }, []);
}

export default function AcompanharCampanha() {
  const token = useToken();
  const [data, setData] = useState<Progress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [showsValues, setShowsValues] = useState(false);

  const downloadChecking = async () => {
    if (!token) return;
    setDownloading(true);
    setDownloadError(null);
    try {
      const res = await publicApiClient.get<Blob>(`/public/campaign-progress/${encodeURIComponent(token)}/checking.pdf`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'checking.pdf';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err: any) {
      setDownloadError(err?.response?.status === 429 ? 'Muitos downloads seguidos. Tente de novo em alguns minutos.' : 'Não foi possível baixar o relatório agora.');
    } finally {
      setDownloading(false);
    }
  };

  useEffect(() => {
    document.title = 'Acompanhamento da campanha';
    const meta = document.createElement('meta');
    meta.name = 'robots';
    meta.content = 'noindex, nofollow';
    document.head.appendChild(meta);
    return () => {
      document.head.removeChild(meta);
    };
  }, []);

  useEffect(() => {
    if (!token) {
      setError('Link inválido.');
      return;
    }
    publicApiClient
      .get<Progress>(`/public/campaign-progress/${encodeURIComponent(token)}`)
      .then((res) => {
        setData(res.data);
        document.title = `${res.data.campaign.name} · acompanhamento`;
      })
      .catch((e) => {
        const status = e?.response?.status;
        setError(
          status === 404
            ? 'Este link não existe mais. Peça um link novo a quem enviou.'
            : status === 429
              ? 'Muitos acessos em pouco tempo. Tente de novo em alguns minutos.'
              : 'Não foi possível carregar agora. Tente de novo em instantes.',
        );
      });
  }, [token]);

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-6">
        <div className="max-w-md rounded-lg border border-gray-200 bg-white p-6 text-center text-gray-700">{error}</div>
      </div>
    );
  }
  if (!data) {
    return <div className="min-h-screen flex items-center justify-center bg-gray-50 text-gray-500">Carregando...</div>;
  }

  const { exhibitor, campaign, summary, faces } = data;
  const color = /^#[0-9a-f]{6}$/i.test(String(exhibitor.primaryColor ?? '')) ? (exhibitor.primaryColor as string) : '#4F46E5';
  const located = faces.filter((f) => f.latitude != null && f.longitude != null);
  const center: [number, number] = located.length
    ? [located.reduce((s, f) => s + (f.latitude as number), 0) / located.length, located.reduce((s, f) => s + (f.longitude as number), 0) / located.length]
    : [-15.793889, -47.882778];
  const logo = resolveUploadsUrl(exhibitor.logoUrl);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b">
        <div className="max-w-5xl mx-auto px-4 py-4 flex items-center gap-3">
          {logo ? <img src={logo} alt="" className="h-10 w-10 rounded object-cover" /> : null}
          <div className="min-w-0">
            <div className="text-xs text-gray-500">Acompanhamento da campanha</div>
            <div className="font-semibold text-gray-900 truncate">{exhibitor.name ?? 'Exibidor'}</div>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">
        <section className="rounded-lg bg-white border border-gray-200 p-5 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl font-semibold text-gray-900">{campaign.name}</h1>
            <span className="rounded-full px-3 py-1 text-xs font-medium text-white" style={{ backgroundColor: color }}>
              {STATUS[campaign.status] ?? campaign.status}
            </span>
          </div>
          {campaign.clientName ? <div className="text-sm text-gray-600">Anunciante: {campaign.clientName}</div> : null}
          <div className="flex flex-wrap gap-4 text-sm text-gray-700">
            <span className="flex items-center gap-1">
              <CalendarDays className="w-4 h-4" /> {day(campaign.startDate)} a {day(campaign.endDate)}
            </span>
            <span className="flex items-center gap-1">
              <MapPin className="w-4 h-4" /> {summary.faces} {summary.faces === 1 ? 'face' : 'faces'}
              {summary.cities.length ? ` em ${summary.cities.join(', ')}` : ''}
            </span>
            <span className="flex items-center gap-1">
              <Camera className="w-4 h-4" /> {summary.installed} de {summary.faces} com foto
              {summary.proofPhotos ? ` · ${summary.proofPhotos} foto(s) de comprovação` : ''}
            </span>
          </div>
          <div className="pt-1">
            <button
              type="button"
              onClick={() => void downloadChecking()}
              disabled={downloading}
              className="inline-flex items-center gap-2 rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-800 hover:bg-gray-50"
            >
              {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileDown className="w-4 h-4" />}
              Baixar relatório de checking (PDF)
            </button>
            {downloadError ? <div className="pt-1 text-xs text-red-600">{downloadError}</div> : null}
          </div>
        </section>

        {located.length > 0 && (
          <section className="rounded-lg overflow-hidden border border-gray-200 bg-white" style={{ height: 320 }}>
            <MapContainer center={center} zoom={located.length > 1 ? 12 : 15} style={{ height: '100%', width: '100%' }} scrollWheelZoom={false}>
              <TileLayer attribution="&copy; OpenStreetMap" url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
              {located.map((f) => (
                <Marker key={f.key} position={[f.latitude as number, f.longitude as number]} icon={markerIcon}>
                  <Popup>
                    {f.pointName}
                    {faceText(f.faceLabel)}
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </section>
        )}

        <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {faces.map((f) => {
            const proofs = f.proofs ?? [];
            const latest = proofs.length ? proofs[proofs.length - 1] : null;
            const photo = resolveUploadsUrl(f.installationPhotoUrl) ?? resolveUploadsUrl(latest?.photoUrl);
            const photoAt = f.installationPhotoUrl ? f.installationPhotoAt : latest?.takenAt ?? null;
            const reference = resolveUploadsUrl(f.referenceImageUrl);
            const image = photo ?? reference;
            return (
              <article key={f.key} className="rounded-lg bg-white border border-gray-200 overflow-hidden">
                {image ? (
                  <a href={image} target="_blank" rel="noreferrer">
                    <img src={image} alt="" className="w-full h-48 object-cover" loading="lazy" />
                  </a>
                ) : (
                  <div className="w-full h-48 bg-gray-100 flex items-center justify-center text-sm text-gray-400">Sem foto ainda</div>
                )}
                <div className="p-4 space-y-1">
                  <div className="font-medium text-gray-900">
                    {f.pointName ?? 'Ponto'}
                    {faceText(f.faceLabel)}
                  </div>
                  <div className="text-sm text-gray-600">
                    {[f.address, [f.city, f.state].filter(Boolean).join('/')].filter(Boolean).join(' · ') || '-'}
                  </div>
                  <div className="text-xs text-gray-500">
                    {[prettyCategory(f.subcategory), f.widthM && f.heightM ? `${f.widthM} m x ${f.heightM} m` : null, `${day(f.startDate)} a ${day(f.endDate)}`]
                      .filter(Boolean)
                      .join(' · ')}
                  </div>
                  <div className="pt-1 text-sm">
                    {photo ? (
                      <span className="flex items-center gap-1 text-green-700">
                        <CheckCircle2 className="w-4 h-4" /> Instalada · foto de {when(photoAt)}
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-gray-500">
                        <Clock className="w-4 h-4" /> Aguardando foto de instalação{reference ? ' (imagem de referência do ponto)' : ''}
                      </span>
                    )}
                  </div>
                  {proofs.length > 0 && (
                    <div className="pt-3 space-y-2">
                      <div className="text-xs font-medium text-gray-700">Fotos de comprovação ({proofs.length})</div>
                      <div className="grid grid-cols-3 gap-2">
                        {proofs.map((p, i) => {
                          const url = resolveUploadsUrl(p.photoUrl);
                          const distance = describeDistance(p.distanceM);
                          const caption = [when(p.takenAt), describeProofSource(p), distance?.text, p.note].filter(Boolean).join(' · ');
                          return url ? (
                            <a key={`${f.key}-${i}`} href={url} target="_blank" rel="noreferrer" title={caption} className="block">
                              <img src={url} alt={caption} className="w-full h-20 object-cover rounded" loading="lazy" />
                              <div className="text-xs text-gray-500 truncate">{when(p.takenAt)}</div>
                            </a>
                          ) : null;
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </section>

        {token ? <PublicPortalSections token={token} onFinancial={setShowsValues} /> : null}

        <footer className="text-xs text-gray-500 text-center space-y-1 pb-6">
          <div>
            Atualizado em {when(data.generatedAt)}.{showsValues ? '' : ' Esta página não mostra valores.'}
          </div>
          {[exhibitor.email, exhibitor.phone, exhibitor.site].filter(Boolean).length ? (
            <div>Contato: {[exhibitor.email, exhibitor.phone, exhibitor.site].filter(Boolean).join(' · ')}</div>
          ) : null}
          <div>Feito com OneMedia</div>
        </footer>
      </main>
    </div>
  );
}
