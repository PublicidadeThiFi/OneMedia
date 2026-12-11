import { useEffect, useRef, useState } from 'react';
import { Camera, FileArchive, FileDown, Loader2, MapPin, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { resolveUploadsUrl } from '../../lib/format';
import { Button } from '../ui/button';
import { FileDropZone } from '../ui/file-dropzone';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '../ui/alert-dialog';
import { describeDistance, describeProofSource, proofErrorMessage } from '../../lib/campaignProofs';
import { CheckingReportDialog } from './CheckingReportDialog';
import { CHECKING_STORAGE_KEY, checkingQuery, restoreCheckingOptions } from '../../lib/checkingReport';

type Proof = {
  id: string;
  photoUrl: string | null;
  takenAt: string | null;
  takenAtSource: 'EXIF' | 'DEVICE' | 'UPLOAD' | null;
  locationSource: 'EXIF' | 'DEVICE' | null;
  distanceM: number | null;
  note: string | null;
};
type Face = {
  mediaUnitId: string;
  label: string | null;
  pointName: string | null;
  city: string | null;
  state: string | null;
  hasLocation: boolean;
  proofs: Proof[];
};
type ProofsView = { maxPerFace: number; faces: Face[] };

const dateTime = (v: string | null) =>
  v
    ? new Date(v).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : '-';

function currentPosition(): Promise<{ lat: number; lng: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 },
    );
  });
}

/** Onda 3: fotos de comprovação (checking) da campanha, várias por face, com data e GPS. */
export function CampaignProofsPanel({ campaignId }: { campaignId: string }) {
  const [view, setView] = useState<ProofsView | null>(null);
  const [available, setAvailable] = useState(true);
  const [sending, setSending] = useState<string | null>(null);
  const [useDeviceLocation, setUseDeviceLocation] = useState(true);
  const [toDelete, setToDelete] = useState<Proof | null>(null);
  const [reportOpen, setReportOpen] = useState(false);
  const [kitBusy, setKitBusy] = useState(false);

  // Onda 4: kit de faturamento (proposta, assinatura, checking e NFS-e num .zip).
  const downloadKit = async () => {
    setKitBusy(true);
    try {
      let opts;
      try {
        opts = restoreCheckingOptions(window.localStorage.getItem(CHECKING_STORAGE_KEY));
      } catch {
        opts = restoreCheckingOptions(null);
      }
      const res = await apiClient.get<Blob>(`/campaigns/${campaignId}/billing-kit`, {
        params: checkingQuery(opts),
        responseType: 'blob',
      });
      const m = /filename="?([^";]+)"?/i.exec(res.headers['content-disposition'] || '');
      const url = window.URL.createObjectURL(new Blob([res.data], { type: 'application/zip' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = m ? m[1] : 'kit-faturamento.zip';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Kit de faturamento baixado. Confira o resumo dentro do arquivo.');
    } catch {
      toast.error('Não foi possível montar o kit agora.');
    } finally {
      setKitBusy(false);
    }
  };
  const [sendOpen, setSendOpen] = useState(false);
  const notes = useRef<Record<string, string>>({});

  const load = async () => {
    try {
      const res = await apiClient.get<ProofsView>(`/campaigns/${campaignId}/proofs`);
      setView(res.data);
    } catch (err: any) {
      if (err?.response?.status === 404) setAvailable(false);
    }
  };

  useEffect(() => {
    setView(null);
    setAvailable(true);
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [campaignId]);

  if (!available) return null;
  if (!view) return <div className="text-sm text-gray-500">Carregando fotos de comprovação...</div>;

  const send = async (face: Face, list: FileList | null, input: HTMLInputElement) => {
    const files = Array.from(list ?? []);
    input.value = '';
    if (!files.length) return;
    const room = view.maxPerFace - face.proofs.length;
    if (room <= 0) {
      toast.error(`Esta face já tem ${view.maxPerFace} fotos. Apague alguma para enviar outra.`);
      return;
    }
    const batch = files.slice(0, room);
    if (files.length > room) toast.info(`Só cabem mais ${room} foto(s) nesta face. Enviando as primeiras.`);
    setSending(face.mediaUnitId);
    try {
      const where = useDeviceLocation ? await currentPosition() : null;
      let ok = 0;
      for (const file of batch) {
        const fd = new FormData();
        fd.append('file', file);
        if (where) {
          fd.append('latitude', String(where.lat));
          fd.append('longitude', String(where.lng));
        }
        if (file.lastModified) fd.append('takenAt', new Date(file.lastModified).toISOString());
        const note = (notes.current[face.mediaUnitId] || '').trim();
        if (note) fd.append('note', note);
        try {
          await apiClient.post(`/campaigns/${campaignId}/proofs/${face.mediaUnitId}`, fd, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
          ok += 1;
        } catch (err: any) {
          toast.error(`${file.name}: ${proofErrorMessage(err)}`);
        }
      }
      if (ok) toast.success(ok === 1 ? 'Foto enviada.' : `${ok} fotos enviadas.`);
      await load();
    } finally {
      setSending(null);
    }
  };

  const remove = async (proof: Proof) => {
    try {
      await apiClient.delete(`/campaigns/${campaignId}/proofs/${proof.id}`);
      toast.success('Foto apagada.');
      await load();
    } catch (err: any) {
      toast.error(proofErrorMessage(err));
    }
  };

  const total = view.faces.reduce((n, f) => n + f.proofs.length, 0);
  const withPhotos = view.faces.filter((f) => f.proofs.length > 0).length;

  return (
    <div className="space-y-4">
      <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-blue-900 font-medium">Comprovação da campanha</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" onClick={() => setReportOpen(true)}>
              <FileDown className="mr-2 h-4 w-4" /> Relatório de checking (PDF)
            </Button>
            <Button size="sm" variant="outline" onClick={() => setSendOpen(true)}>
              <Send className="mr-2 h-4 w-4" /> Enviar ao cliente
            </Button>
            <Button size="sm" variant="outline" disabled={kitBusy} onClick={downloadKit} title="Proposta, assinatura, checking e notas fiscais num arquivo só">
              {kitBusy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <FileArchive className="mr-2 h-4 w-4" />} Kit de faturamento (.zip)
            </Button>
          </div>
        </div>
        <p className="text-sm text-blue-800">
          Envie quantas fotos quiser por face durante a campanha. A data e o local saem da própria foto quando a câmera
          grava essa informação. Essas fotos aparecem no link de acompanhamento e vão para o relatório de checking.
        </p>
        <p className="text-sm text-blue-800">
          {withPhotos} de {view.faces.length} face(s) com foto • {total} foto(s) no total
        </p>
        <label className="flex items-center gap-2 text-sm text-blue-900">
          <input type="checkbox" checked={useDeviceLocation} onChange={(e) => setUseDeviceLocation(e.target.checked)} />
          Usar a localização deste aparelho quando a foto não tiver GPS
        </label>
      </div>

      {view.faces.length === 0 && <div className="text-sm text-gray-500">Esta campanha não tem faces.</div>}

      {view.faces.map((face) => {
        const busy = sending === face.mediaUnitId;
        const title = [face.pointName, face.label ? `Face ${face.label}` : null].filter(Boolean).join(' • ');
        const place = [face.city, face.state].filter(Boolean).join('/');
        return (
          <div key={face.mediaUnitId} className="border rounded-lg p-4 space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-medium text-gray-900">{title || 'Face'}</p>
                <p className="text-xs text-gray-500">
                  {place || 'Sem cidade'} • {face.proofs.length} de {view.maxPerFace} foto(s)
                  {!face.hasLocation && ' • ponto sem coordenadas, a distância não é calculada'}
                </p>
              </div>
            </div>

            <FileDropZone label="Solte as fotos aqui" disabled={busy} className="rounded-lg border border-dashed p-3">
              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex">
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    disabled={busy}
                    onChange={(e) => void send(face, e.target.files, e.target)}
                  />
                  <span className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm hover:bg-gray-50">
                    {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                    {busy ? 'Enviando...' : 'Escolher ou tirar fotos'}
                  </span>
                </label>
                <input
                  type="text"
                  placeholder="Observação (opcional), vale para as próximas fotos"
                  maxLength={300}
                  className="flex-1 min-w-48 rounded-md border px-3 py-2 text-sm"
                  onChange={(e) => {
                    notes.current[face.mediaUnitId] = e.target.value;
                  }}
                />
              </div>
              <p className="mt-2 text-xs text-gray-500">Ou arraste várias fotos do computador para cá.</p>
            </FileDropZone>

            {face.proofs.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {face.proofs.map((proof) => {
                  const url = resolveUploadsUrl(proof.photoUrl);
                  const distance = describeDistance(proof.distanceM);
                  return (
                    <div key={proof.id} className="border rounded-md overflow-hidden">
                      {url ? (
                        <a href={url} target="_blank" rel="noreferrer">
                          <img src={url} alt="Foto de comprovação" className="h-32 w-full object-cover" loading="lazy" />
                        </a>
                      ) : null}
                      <div className="p-2 space-y-1 text-xs text-gray-600">
                        <p className="text-gray-900">{dateTime(proof.takenAt)}</p>
                        <p>{describeProofSource(proof)}</p>
                        {distance && (
                          <p className={distance.far ? 'text-amber-700' : 'text-green-700'}>
                            <MapPin className="inline h-3 w-3 mr-1" />
                            {distance.text}
                          </p>
                        )}
                        {proof.note && <p className="italic">{proof.note}</p>}
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 text-red-600 hover:underline"
                          onClick={() => setToDelete(proof)}
                        >
                          <Trash2 className="h-3 w-3" /> Apagar
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}

      <CheckingReportDialog campaignId={campaignId} open={reportOpen} onOpenChange={setReportOpen} />
      <CheckingReportDialog campaignId={campaignId} open={sendOpen} onOpenChange={setSendOpen} mode="email" />

      <AlertDialog open={!!toDelete} onOpenChange={(open) => !open && setToDelete(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Apagar esta foto?</AlertDialogTitle>
            <AlertDialogDescription>A foto sai da comprovação e do link de acompanhamento.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const proof = toDelete;
                setToDelete(null);
                if (proof) void remove(proof);
              }}
            >
              Apagar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
