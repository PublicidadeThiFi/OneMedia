import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import apiClient from '../../lib/apiClient';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigation } from '../../contexts/NavigationContext';

type Announcement = { id: string; message: string; linkUrl: string | null; linkLabel: string | null; tone: 'info' | 'warning' | 'success' };

// Cores em style (o CSS do painel é pré-gerado e não tem todas as classes).
const TONES: Record<Announcement['tone'], { background: string; color: string; borderColor: string }> = {
  info: { background: '#eef2ff', color: '#312e81', borderColor: '#e0e7ff' },
  warning: { background: '#fffbeb', color: '#78350f', borderColor: '#fde68a' },
  success: { background: '#ecfdf5', color: '#064e3b', borderColor: '#d1fae5' },
};

/** Avisos gerais escritos pela OneMedia no console. O X fecha para sempre para este usuário. */
export function PlatformAnnouncementsBanner() {
  const { user } = useAuth();
  const navigate = useNavigation();
  const [items, setItems] = useState<Announcement[]>([]);

  useEffect(() => {
    if (!user) return;
    let alive = true;
    apiClient
      .get<Announcement[]>('/announcements')
      .then((r) => {
        if (alive) setItems(Array.isArray(r.data) ? r.data : []);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [user?.id]);

  const dismiss = (id: string) => {
    setItems((list) => list.filter((a) => a.id !== id));
    apiClient.post(`/announcements/${encodeURIComponent(id)}/dismiss`).catch(() => undefined);
  };

  if (!items.length) return null;
  return (
    <>
      {items.map((a) => {
        const internal = !!a.linkUrl && a.linkUrl.startsWith('/') && !a.linkUrl.startsWith('//');
        const external = !!a.linkUrl && a.linkUrl.startsWith('https://');
        return (
          <div
            key={a.id}
            role="status"
            className="px-4 md:px-8 py-2.5 border-b text-sm flex items-start gap-3"
            style={TONES[a.tone] ?? TONES.info}
          >
            <div className="flex-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>{a.message}</span>
              {internal && (
                <button type="button" onClick={() => navigate(a.linkUrl as string)} className="font-medium underline hover:no-underline">
                  {a.linkLabel || 'Saiba mais'}
                </button>
              )}
              {external && (
                <a href={a.linkUrl as string} target="_blank" rel="noopener noreferrer" className="font-medium underline hover:no-underline">
                  {a.linkLabel || 'Saiba mais'}
                </a>
              )}
            </div>
            <button
              type="button"
              aria-label="Fechar aviso"
              title="Fechar e não mostrar mais"
              onClick={() => dismiss(a.id)}
              className="p-0.5 rounded opacity-70 hover:opacity-100"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </>
  );
}
