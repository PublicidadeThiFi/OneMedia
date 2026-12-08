/** Onda 3: opções do relatório de checking em PDF (o painel lembra a última escolha neste navegador). */

export type CheckingPhotoMode = 'last' | 'three' | 'all';

export type CheckingReportOptions = {
  title: string;
  photos: CheckingPhotoMode;
  installation: boolean;
  gps: boolean;
  dooh: boolean;
  signature: boolean;
  notes: string;
  from: string;
  to: string;
};

export const DEFAULT_CHECKING_OPTIONS: CheckingReportOptions = {
  title: 'Relatório de checking',
  photos: 'three',
  installation: true,
  gps: true,
  dooh: true,
  signature: true,
  notes: '',
  from: '',
  to: '',
};

export const CHECKING_STORAGE_KEY = 'onemedia.checkingReport.v1';

/** Só título, fotos e as caixas ficam salvos; período e observações são de cada relatório. */
export function restoreCheckingOptions(raw: string | null | undefined): CheckingReportOptions {
  const base = { ...DEFAULT_CHECKING_OPTIONS };
  if (!raw) return base;
  try {
    const saved = JSON.parse(raw);
    if (saved && typeof saved === 'object') {
      if (typeof saved.title === 'string' && saved.title.trim()) base.title = saved.title.slice(0, 80);
      if (['last', 'three', 'all'].includes(saved.photos)) base.photos = saved.photos;
      for (const k of ['installation', 'gps', 'dooh', 'signature'] as const) {
        if (typeof saved[k] === 'boolean') base[k] = saved[k];
      }
    }
  } catch {
    // ignora o que estiver estragado
  }
  return base;
}

export function persistableCheckingOptions(o: CheckingReportOptions): string {
  const { title, photos, installation, gps, dooh, signature } = o;
  return JSON.stringify({ title, photos, installation, gps, dooh, signature });
}

export function checkingQuery(o: CheckingReportOptions): Record<string, string> {
  const q: Record<string, string> = {
    photos: o.photos,
    installation: o.installation ? '1' : '0',
    gps: o.gps ? '1' : '0',
    dooh: o.dooh ? '1' : '0',
    signature: o.signature ? '1' : '0',
  };
  if (o.title.trim()) q.title = o.title.trim().slice(0, 80);
  if (o.notes.trim()) q.notes = o.notes.trim().slice(0, 600);
  if (/^\d{4}-\d{2}-\d{2}$/.test(o.from)) q.from = o.from;
  if (/^\d{4}-\d{2}-\d{2}$/.test(o.to)) q.to = o.to;
  return q;
}

export function checkingPeriodError(o: CheckingReportOptions): string | null {
  if (o.from && o.to && o.from > o.to) return 'A data inicial é depois da final.';
  return null;
}
