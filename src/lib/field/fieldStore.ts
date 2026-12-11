// Onda 3: app de campo. Guarda no celular (IndexedDB) a lista de ordens de serviço
// e as fotos tiradas sem sinal, até conseguirem ser enviadas.

export type FieldFace = {
  mediaUnitId: string;
  label: string | null;
  pointName: string | null;
  mediaType: string | null;
  size: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  imageUrl: string | null;
  proofCount: number;
  lastProofAt: string | null;
};

export type FieldOrder = {
  campaignId: string;
  name: string;
  clientName: string | null;
  status: string;
  task: 'INSTALL' | 'PROOF';
  startDate: string;
  endDate: string;
  checkInDeadlineAt: string | null;
  faces: FieldFace[];
  done: number;
};

export type FieldOrdersSnapshot = { generatedAt: string; savedAt: string; orders: FieldOrder[] };

export type QueuedPhoto = {
  id: string;
  campaignId: string;
  mediaUnitId: string;
  blob: Blob;
  name: string;
  takenAt: string;
  latitude: number | null;
  longitude: number | null;
  accuracyM: number | null;
  note: string | null;
  createdAt: string;
  attempts: number;
  /** Mensagem do servidor quando ele recusou a foto (não adianta reenviar sozinho). */
  error: string | null;
};

const DB_NAME = 'onemedia-field';
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('queue')) db.createObjectStore('queue', { keyPath: 'id' });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await openDb();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const t = db.transaction(store, mode);
      const req = fn(t.objectStore(store));
      let result: T | undefined;
      if (req) req.onsuccess = () => (result = req.result);
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  } finally {
    db.close();
  }
}

/** Separa por empresa/usuário para não misturar contas no mesmo aparelho. */
function ordersKey(owner: string) {
  return `orders:${owner}`;
}

export async function saveOrders(owner: string, snapshot: FieldOrdersSnapshot) {
  await tx('kv', 'readwrite', (s) => s.put(snapshot, ordersKey(owner)));
}

export async function loadOrders(owner: string): Promise<FieldOrdersSnapshot | null> {
  return ((await tx<FieldOrdersSnapshot>('kv', 'readonly', (s) => s.get(ordersKey(owner)))) as FieldOrdersSnapshot) ?? null;
}

export async function enqueuePhoto(item: QueuedPhoto) {
  await tx('queue', 'readwrite', (s) => s.put(item));
}

export async function listQueue(): Promise<QueuedPhoto[]> {
  const all = ((await tx<QueuedPhoto[]>('queue', 'readonly', (s) => s.getAll())) as QueuedPhoto[]) ?? [];
  return all.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export async function updateQueued(item: QueuedPhoto) {
  await tx('queue', 'readwrite', (s) => s.put(item));
}

export async function removeQueued(id: string) {
  await tx('queue', 'readwrite', (s) => s.delete(id));
}

export function newId(): string {
  try {
    return crypto.randomUUID();
  } catch {
    return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }
}
