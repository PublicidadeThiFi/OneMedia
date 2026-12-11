import apiClient from '../apiClient';
import { listQueue, removeQueued, updateQueued, type QueuedPhoto } from './fieldStore';

export type SyncResult = { sent: number; failed: number; offline: boolean };

/** Erro que não melhora tentando de novo (foto recusada pelo servidor). */
export function isPermanentFailure(status: number | undefined): boolean {
  if (!status) return false;
  return status >= 400 && status < 500 && ![401, 408, 409, 425, 429].includes(status);
}

function serverMessage(error: any): string {
  const raw = error?.response?.data?.message;
  return (Array.isArray(raw) ? raw.join(', ') : raw) || 'O servidor recusou esta foto.';
}

let running: Promise<SyncResult> | null = null;

/**
 * Envia as fotos da fila, na ordem em que foram tiradas. Para no primeiro erro de rede
 * (sem sinal). Foto recusada pelo servidor fica marcada com o motivo para a pessoa ver.
 */
export function syncQueue(onProgress?: () => void): Promise<SyncResult> {
  if (running) return running;
  running = (async () => {
    const result: SyncResult = { sent: 0, failed: 0, offline: false };
    const items = (await listQueue()).filter((q) => !q.error);
    for (const item of items) {
      try {
        await sendOne(item);
        await removeQueued(item.id);
        result.sent += 1;
      } catch (error: any) {
        const status = error?.response?.status as number | undefined;
        if (isPermanentFailure(status)) {
          await updateQueued({ ...item, attempts: item.attempts + 1, error: serverMessage(error) });
          result.failed += 1;
        } else {
          await updateQueued({ ...item, attempts: item.attempts + 1 });
          result.offline = !status;
          break;
        }
      }
      onProgress?.();
    }
    return result;
  })().finally(() => {
    running = null;
  });
  return running;
}

async function sendOne(item: QueuedPhoto) {
  const form = new FormData();
  form.append('file', item.blob, item.name);
  form.append('takenAt', item.takenAt);
  if (item.latitude != null && item.longitude != null) {
    form.append('latitude', String(item.latitude));
    form.append('longitude', String(item.longitude));
  }
  if (item.note) form.append('note', item.note);
  await apiClient.post(`/campaigns/${item.campaignId}/proofs/${item.mediaUnitId}`, form, {
    headers: { 'Content-Type': 'multipart/form-data' },
    timeout: 120_000,
  });
}
