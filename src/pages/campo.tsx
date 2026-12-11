import { useCallback, useEffect, useRef, useState } from 'react';
import { Toaster, toast } from 'sonner';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  CloudOff,
  Download,
  Loader2,
  MapPin,
  RefreshCw,
  Trash2,
  Wifi,
} from 'lucide-react';
import apiClient from '../lib/apiClient';
import { getAccessToken, getPersistenceMode, getRefreshToken } from '../lib/authStorage';
import { resolveUploadsUrl } from '../lib/format';
import {
  enqueuePhoto,
  listQueue,
  loadOrders,
  newId,
  removeQueued,
  saveOrders,
  updateQueued,
  type FieldOrder,
  type FieldOrdersSnapshot,
  type QueuedPhoto,
} from '../lib/field/fieldStore';
import { syncQueue } from '../lib/field/fieldSync';
import { compressPhoto, currentPosition, ownerKeyFromToken } from '../lib/field/fieldDevice';

/**
 * Onda 3: app de campo (instalável, funciona sem sinal).
 * Ordens de serviço ficam salvas no celular; fotos tiradas sem sinal entram numa fila
 * com a hora e o GPS do aparelho e são enviadas sozinhas quando a conexão volta.
 */

const OWNER_KEY = 'onemedia-field-owner';

const dateBr = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'UTC' }) : '-');
const timeBr = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR') : '-');

function mapsUrl(lat: number | null, lng: number | null, address: string | null) {
  if (lat != null && lng != null) return `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
  if (address) return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
  return null;
}

function useOnline() {
  const [online, setOnline] = useState(typeof navigator === 'undefined' ? true : navigator.onLine);
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

function useFieldServiceWorker() {
  useEffect(() => {
    // Manifesto só nesta tela: é ela que vira o app instalado.
    if (!document.querySelector('link[rel="manifest"]')) {
      const link = document.createElement('link');
      link.rel = 'manifest';
      link.href = '/campo.webmanifest';
      document.head.appendChild(link);
    }
    if (!('serviceWorker' in navigator)) return;
    let cancelled = false;
    void navigator.serviceWorker
      .register('/campo-sw.js', { scope: '/campo' })
      .then(async (reg) => {
        const worker = reg.active || reg.waiting || reg.installing;
        if (!worker || cancelled) return;
        const send = () => {
          const urls = performance
            .getEntriesByType('resource')
            .map((e) => e.name)
            .filter((u) => u.startsWith(window.location.origin + '/'));
          reg.active?.postMessage({ type: 'CACHE_URLS', urls });
          if (navigator.onLine) reg.active?.postMessage({ type: 'REFRESH_SHELL' });
        };
        if (reg.active) send();
        else worker.addEventListener('statechange', () => reg.active && send());
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);
}

export default function CampoPage() {
  const online = useOnline();
  useFieldServiceWorker();
  const signedIn = Boolean(getAccessToken() || getRefreshToken());
  // Conta dona das ordens salvas. Sem sinal o token curto pode não existir: usa a última conhecida.
  const [owner, setOwner] = useState<string>(
    () => localStorage.getItem(OWNER_KEY) || ownerKeyFromToken(getAccessToken()),
  );
  const [snapshot, setSnapshot] = useState<FieldOrdersSnapshot | null>(null);
  const [queue, setQueue] = useState<QueuedPhoto[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [filter, setFilter] = useState<'ALL' | 'INSTALL' | 'PROOF'>('ALL');
  const [installEvent, setInstallEvent] = useState<any>(null);

  const refreshQueue = useCallback(async () => setQueue(await listQueue()), []);

  const fetchOrders = useCallback(async () => {
    if (!navigator.onLine) return;
    setLoading(true);
    try {
      const res = await apiClient.get<{ generatedAt: string; orders: FieldOrder[] }>('/field/orders');
      const snap: FieldOrdersSnapshot = { ...res.data, savedAt: new Date().toISOString() };
      const current = ownerKeyFromToken(getAccessToken());
      localStorage.setItem(OWNER_KEY, current);
      setOwner(current);
      setSnapshot(snap);
      await saveOrders(current, snap);
    } catch (error: any) {
      if (error?.response?.status === 403) toast.error('Seu perfil não tem acesso ao app de campo.');
      else if (error?.response) toast.error('Não foi possível atualizar as ordens agora.');
    } finally {
      setLoading(false);
    }
  }, []);

  const runSync = useCallback(async () => {
    if (!navigator.onLine) return;
    setSyncing(true);
    try {
      const res = await syncQueue(() => void refreshQueue());
      if (res.sent) {
        toast.success(`${res.sent} foto(s) enviada(s).`);
        await fetchOrders();
      }
      if (res.failed) toast.error(`${res.failed} foto(s) recusada(s). Veja o motivo na lista.`);
    } finally {
      setSyncing(false);
      await refreshQueue();
    }
  }, [fetchOrders, refreshQueue]);

  useEffect(() => {
    if (!signedIn) return;
    void (async () => {
      const saved = await loadOrders(owner).catch(() => null);
      if (saved) setSnapshot(saved);
      await refreshQueue();
      await fetchOrders();
      await runSync();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signedIn]);

  useEffect(() => {
    if (online && signedIn) void runSync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online]);

  // Tenta de novo a cada minuto enquanto houver fila (sinal fraco vai e volta).
  useEffect(() => {
    if (!queue.some((q) => !q.error)) return;
    const t = window.setInterval(() => void runSync(), 60_000);
    return () => window.clearInterval(t);
  }, [queue, runSync]);

  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallEvent(e);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const pendingFor = (campaignId: string, mediaUnitId?: string) =>
    queue.filter((q) => q.campaignId === campaignId && (!mediaUnitId || q.mediaUnitId === mediaUnitId)).length;

  const addPhotos = async (order: FieldOrder, mediaUnitId: string, files: File[], note: string | null) => {
    if (!files.length) return;
    const takenAt = new Date().toISOString();
    const pos = await currentPosition();
    for (const file of files) {
      const blob = await compressPhoto(file);
      await enqueuePhoto({
        id: newId(),
        campaignId: order.campaignId,
        mediaUnitId,
        blob,
        name: (file.name || 'foto.jpg').replace(/\.(heic|heif|png|webp)$/i, '.jpg'),
        takenAt,
        latitude: pos?.lat ?? null,
        longitude: pos?.lng ?? null,
        accuracyM: pos?.accuracy ?? null,
        note,
        createdAt: new Date().toISOString(),
        attempts: 0,
        error: null,
      });
    }
    await refreshQueue();
    toast.success(
      navigator.onLine
        ? `${files.length} foto(s) na fila de envio.`
        : `${files.length} foto(s) salvas no celular. Envio automático quando voltar o sinal.`,
    );
    if (!pos) toast.info('Sem GPS nesta foto. Ative a localização do celular para registrar o local.');
    void runSync();
  };

  if (!signedIn) {
    return (
      <Shell online={online}>
        <div className="rounded-xl border bg-white p-5 text-sm text-gray-700 space-y-3">
          <p>Entre na sua conta da OneMedia para baixar as ordens de serviço.</p>
          <p className="text-gray-500">Marque “manter conectado” no login para o app funcionar sem sinal.</p>
          <a className="inline-flex rounded-lg bg-indigo-600 px-4 py-2 font-medium text-white" href="/login">
            Entrar
          </a>
          <p className="text-xs text-gray-500">Depois de entrar, volte para esta tela (endereço /campo).</p>
        </div>
      </Shell>
    );
  }

  const orders = (snapshot?.orders ?? []).filter((o) => filter === 'ALL' || o.task === filter);
  const open = snapshot?.orders.find((o) => o.campaignId === openId) ?? null;
  const failed = queue.filter((q) => q.error);
  const waiting = queue.length - failed.length;

  return (
    <Shell online={online}>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          type="button"
          onClick={() => {
            void fetchOrders();
            void runSync();
          }}
          disabled={!online || loading || syncing}
          className="inline-flex items-center gap-1 rounded-lg border bg-white px-3 py-2 disabled:opacity-50"
        >
          {loading || syncing ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Atualizar
        </button>
        {waiting > 0 && (
          <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">{waiting} foto(s) aguardando envio</span>
        )}
        {installEvent && (
          <button
            type="button"
            className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-white"
            onClick={async () => {
              installEvent.prompt();
              await installEvent.userChoice.catch(() => undefined);
              setInstallEvent(null);
            }}
          >
            <Download className="h-4 w-4" />
            Instalar app
          </button>
        )}
      </div>
      <div className="text-xs text-gray-500">
        Ordens atualizadas em {timeBr(snapshot?.savedAt ?? null)}
        {getPersistenceMode() === 'session' ? ' · Dica: entre com “manter conectado” para usar sem sinal.' : ''}
      </div>

      {failed.length > 0 && (
        <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm">
          <div className="font-medium text-red-800">Fotos recusadas pelo servidor</div>
          {failed.map((q) => (
            <div key={q.id} className="flex items-center justify-between gap-2">
              <span className="text-red-700">{q.error}</span>
              <span className="flex gap-1">
                <button
                  type="button"
                  className="rounded border border-red-300 bg-white px-2 py-1 text-xs"
                  onClick={async () => {
                    await updateQueued({ ...q, error: null });
                    await refreshQueue();
                    void runSync();
                  }}
                >
                  Tentar de novo
                </button>
                <button
                  type="button"
                  aria-label="Descartar foto"
                  className="rounded border border-red-300 bg-white px-2 py-1 text-xs"
                  onClick={async () => {
                    await removeQueued(q.id);
                    await refreshQueue();
                  }}
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </span>
            </div>
          ))}
        </div>
      )}

      {open ? (
        <OrderDetail order={open} pendingFor={pendingFor} onBack={() => setOpenId(null)} onPhotos={addPhotos} online={online} />
      ) : (
        <>
          <div className="flex gap-2 text-sm">
            {(
              [
                ['ALL', 'Todas'],
                ['INSTALL', 'Instalar'],
                ['PROOF', 'Comprovar'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-full px-3 py-1 ${filter === key ? 'bg-indigo-600 text-white' : 'border bg-white text-gray-700'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {!snapshot && (
            <div className="rounded-xl border bg-white p-4 text-sm text-gray-600">
              {online ? 'Carregando ordens de serviço...' : 'Sem sinal e sem ordens salvas. Abra o app com internet uma vez.'}
            </div>
          )}
          {snapshot && orders.length === 0 && (
            <div className="rounded-xl border bg-white p-4 text-sm text-gray-600">Nenhuma ordem de serviço para os próximos 14 dias.</div>
          )}
          <div className="space-y-3">
            {orders.map((o) => {
              const pending = pendingFor(o.campaignId);
              return (
                <button
                  key={o.campaignId}
                  type="button"
                  onClick={() => setOpenId(o.campaignId)}
                  className="w-full rounded-xl border bg-white p-4 text-left shadow-sm"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-gray-900">{o.name}</div>
                      <div className="text-sm text-gray-600">{o.clientName ?? '-'}</div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${o.task === 'INSTALL' ? 'bg-blue-100 text-blue-800' : 'bg-emerald-100 text-emerald-800'}`}
                    >
                      {o.task === 'INSTALL' ? 'Instalar' : 'Comprovar'}
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-gray-500">
                    {dateBr(o.startDate)} a {dateBr(o.endDate)}
                    {o.checkInDeadlineAt ? ` · check-in até ${dateBr(o.checkInDeadlineAt)}` : ''}
                  </div>
                  <div className="mt-1 text-xs text-gray-700">
                    {o.done} de {o.faces.length} face(s) com foto{pending ? ` · ${pending} na fila` : ''}
                  </div>
                </button>
              );
            })}
          </div>
        </>
      )}
    </Shell>
  );
}

function Shell({ online, children }: { online: boolean; children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50">
      <Toaster richColors position="top-center" />
      <header className="sticky top-0 z-10 flex items-center justify-between border-b bg-white px-4 py-3">
        <div className="font-semibold text-gray-900">OneMedia Campo</div>
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${online ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-200 text-gray-700'}`}
        >
          {online ? <Wifi className="h-3 w-3" /> : <CloudOff className="h-3 w-3" />}
          {online ? 'Online' : 'Sem sinal'}
        </span>
      </header>
      <main className="mx-auto max-w-xl space-y-3 p-4">{children}</main>
    </div>
  );
}

function OrderDetail({
  order,
  pendingFor,
  onBack,
  onPhotos,
  online,
}: {
  order: FieldOrder;
  pendingFor: (campaignId: string, mediaUnitId?: string) => number;
  onBack: () => void;
  onPhotos: (order: FieldOrder, mediaUnitId: string, files: File[], note: string | null) => Promise<void>;
  online: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [target, setTarget] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  return (
    <div className="space-y-3">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1 text-sm text-indigo-700">
        <ArrowLeft className="h-4 w-4" />
        Ordens
      </button>
      <div className="rounded-xl border bg-white p-4">
        <div className="font-semibold text-gray-900">{order.name}</div>
        <div className="text-sm text-gray-600">{order.clientName ?? '-'}</div>
        <div className="mt-1 text-xs text-gray-500">
          {order.task === 'INSTALL' ? 'Instalação: tire foto de cada face instalada (de perto e de longe).' : 'Comprovação: foto de cada face no ar.'}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        capture="environment"
        multiple
        className="hidden"
        onChange={async (e) => {
          const files = Array.from(e.target.files ?? []);
          e.target.value = '';
          if (!target || !files.length) return;
          setBusy(target);
          try {
            await onPhotos(order, target, files, notes[target]?.trim() || null);
            setNotes((n) => ({ ...n, [target]: '' }));
          } finally {
            setBusy(null);
          }
        }}
      />
      {order.faces.map((f) => {
        const pending = pendingFor(order.campaignId, f.mediaUnitId);
        const map = mapsUrl(f.latitude, f.longitude, f.address);
        const img = online ? resolveUploadsUrl(f.imageUrl) : null;
        return (
          <div key={f.mediaUnitId} className="space-y-2 rounded-xl border bg-white p-4">
            <div className="flex gap-3">
              {img && <img src={img} alt="" className="h-16 w-20 shrink-0 rounded object-cover" loading="lazy" />}
              <div className="min-w-0">
                <div className="font-medium text-gray-900">
                  {f.pointName ?? 'Ponto'} · {f.label ?? 'Face'}
                </div>
                <div className="text-xs text-gray-600">
                  {[f.mediaType, f.size].filter(Boolean).join(' · ')}
                </div>
                <div className="text-xs text-gray-600">{f.address ?? 'Sem endereço'}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 text-xs text-gray-700">
              {f.proofCount > 0 ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : null}
              {f.proofCount} foto(s) enviada(s){f.lastProofAt ? `, última em ${timeBr(f.lastProofAt)}` : ''}
              {pending ? ` · ${pending} na fila` : ''}
            </div>
            <input
              value={notes[f.mediaUnitId] ?? ''}
              onChange={(e) => setNotes((n) => ({ ...n, [f.mediaUnitId]: e.target.value }))}
              placeholder="Observação (opcional): lona rasgada, iluminação apagada..."
              className="w-full rounded-lg border px-3 py-2 text-sm"
              maxLength={300}
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => {
                  setTarget(f.mediaUnitId);
                  inputRef.current?.click();
                }}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-indigo-600 px-3 py-3 text-sm font-medium text-white disabled:opacity-50"
              >
                {busy === f.mediaUnitId ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                Tirar foto
              </button>
              {map && (
                <a
                  href={map}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg border px-3 py-3 text-sm text-gray-700"
                >
                  <MapPin className="h-4 w-4" />
                  Mapa
                </a>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
