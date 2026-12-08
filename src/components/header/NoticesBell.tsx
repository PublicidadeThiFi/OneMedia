import { useCallback, useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import apiClient from '../../lib/apiClient';
import { Popover, PopoverContent, PopoverTrigger } from '../ui/popover';
import { timeAgo } from '../../lib/globalSearch';
import { useOpenAppLink } from './GlobalSearch';

type Notice = { id: string; kind: string; title: string; body: string | null; link: string | null; readAt: string | null; createdAt: string };

/** Onda 3: central de avisos (sino no topo). Atualiza a cada minuto e ao voltar para a aba. */
export function NoticesBell() {
  const [items, setItems] = useState<Notice[]>([]);
  const [unread, setUnread] = useState(0);
  const [available, setAvailable] = useState(true);
  const [open, setOpen] = useState(false);
  const openLink = useOpenAppLink();

  const load = useCallback(async () => {
    try {
      const res = await apiClient.get<{ unread: number; items: Notice[] }>('/notices', { params: { limit: 30 } });
      setItems(Array.isArray(res.data?.items) ? res.data.items : []);
      setUnread(Number(res.data?.unread) || 0);
    } catch (err: any) {
      if (err?.response?.status === 404) setAvailable(false);
    }
  }, []);

  useEffect(() => {
    void load();
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load();
    }, 60_000);
    const onFocus = () => void load();
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(t);
      window.removeEventListener('focus', onFocus);
    };
  }, [load]);

  if (!available) return null;

  const openNotice = async (n: Notice) => {
    if (!n.readAt) {
      setItems((list) => list.map((i) => (i.id === n.id ? { ...i, readAt: new Date().toISOString() } : i)));
      setUnread((u) => Math.max(0, u - 1));
      apiClient.post(`/notices/${n.id}/read`).catch(() => undefined);
    }
    setOpen(false);
    openLink(n.link);
  };

  const readAll = async () => {
    try {
      await apiClient.post('/notices/read-all');
      setItems((list) => list.map((i) => ({ ...i, readAt: i.readAt ?? new Date().toISOString() })));
      setUnread(0);
    } catch {
      // tenta de novo na próxima atualização
    }
  };

  return (
    <Popover open={open} onOpenChange={(v) => { setOpen(v); if (v) void load(); }}>
      <PopoverTrigger asChild>
        <button type="button" className="relative rounded-lg p-2 text-gray-600 hover:bg-gray-100" aria-label={unread ? `Avisos: ${unread} não lidos` : 'Avisos'}>
          <Bell className="h-5 w-5" />
          {unread > 0 && (
            <span className="absolute -top-0.5 -right-0.5 min-w-5 rounded-full bg-red-600 px-1 text-center text-xs leading-5 text-white">
              {unread > 99 ? '99+' : unread}
            </span>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-0">
        <div className="flex items-center justify-between border-b px-3 py-2">
          <p className="text-sm font-medium text-gray-900">Avisos</p>
          {unread > 0 && (
            <button type="button" onClick={() => void readAll()} className="inline-flex items-center gap-1 text-xs text-indigo-700 hover:underline">
              <CheckCheck className="h-3 w-3" /> Marcar todos como lidos
            </button>
          )}
        </div>
        <div className="max-h-[60vh] overflow-y-auto">
          {items.length === 0 && <p className="px-3 py-6 text-center text-sm text-gray-500">Nenhum aviso por enquanto.</p>}
          {items.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => void openNotice(n)}
              className={`block w-full border-b px-3 py-2 text-left last:border-b-0 hover:bg-gray-50 ${n.readAt ? '' : 'bg-indigo-50'}`}
            >
              <span className="flex items-start gap-2">
                {!n.readAt && <span className="mt-1.5 h-2 w-2 flex-none rounded-full bg-indigo-600" />}
                <span className="min-w-0">
                  <span className="block text-sm text-gray-900">{n.title}</span>
                  {n.body && <span className="block text-xs text-gray-600">{n.body}</span>}
                  <span className="block text-xs text-gray-400">{timeAgo(n.createdAt)}</span>
                </span>
              </span>
            </button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
