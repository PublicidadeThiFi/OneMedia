import { useEffect, useRef, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import apiClient from '../../lib/apiClient';
import { useNavigation } from '../../contexts/NavigationContext';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../ui/dialog';
import { SearchGroup, flattenHits, isSameAppPage, safeAppLink } from '../../lib/globalSearch';

/** Abre um link do painel; se for a mesma página, recarrega para o item abrir. */
export function useOpenAppLink() {
  const navigate = useNavigation();
  return (link: string | null | undefined) => {
    const safe = safeAppLink(link);
    if (!safe) return;
    if (isSameAppPage(safe, window.location.pathname)) window.location.assign(safe);
    else navigate(safe);
  };
}

/** Onda 3: busca global (Ctrl+K ou / para abrir). */
export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [groups, setGroups] = useState<SearchGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const seq = useRef(0);
  const openLink = useOpenAppLink();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = /input|textarea|select/i.test((e.target as HTMLElement)?.tagName ?? '') || (e.target as HTMLElement)?.isContentEditable;
      if ((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        setOpen(true);
      } else if (e.key === '/' && !typing) {
        e.preventDefault();
        setOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setGroups([]);
      setLoading(false);
      return;
    }
    const mine = ++seq.current;
    setLoading(true);
    const t = window.setTimeout(() => {
      apiClient
        .get<{ groups: SearchGroup[] }>('/search', { params: { q: term } })
        .then((res) => {
          if (mine !== seq.current) return;
          setGroups(Array.isArray(res.data?.groups) ? res.data.groups : []);
          setActive(0);
        })
        .catch(() => mine === seq.current && setGroups([]))
        .finally(() => mine === seq.current && setLoading(false));
    }, 250);
    return () => window.clearTimeout(t);
  }, [q]);

  const hits = flattenHits(groups);
  const choose = (link: string) => {
    setOpen(false);
    setQ('');
    openLink(link);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, Math.max(hits.length - 1, 0)));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && hits[active]) {
      e.preventDefault();
      choose(hits[active].link);
    }
  };

  let index = -1;
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-500 hover:bg-gray-100"
        aria-label="Buscar no painel"
      >
        <Search className="h-4 w-4" />
        <span className="hidden md:inline">Buscar</span>
        <kbd className="hidden md:inline rounded border border-gray-300 bg-white px-1 text-xs text-gray-500">Ctrl K</kbd>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg p-0 gap-0">
          <DialogTitle className="sr-only">Buscar no painel</DialogTitle>
          <DialogDescription className="sr-only">Digite pelo menos 2 letras.</DialogDescription>
          <div className="flex items-center gap-2 border-b px-4 py-3">
            <Search className="h-4 w-4 text-gray-400" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Buscar cliente, proposta, campanha, ponto ou fatura"
              className="flex-1 bg-transparent text-sm outline-none"
              maxLength={80}
            />
            {loading && <Loader2 className="h-4 w-4 animate-spin text-gray-400" />}
          </div>
          <div className="max-h-[60vh] overflow-y-auto p-2">
            {q.trim().length < 2 && <p className="px-2 py-6 text-center text-sm text-gray-500">Digite pelo menos 2 letras.</p>}
            {q.trim().length >= 2 && !loading && hits.length === 0 && (
              <p className="px-2 py-6 text-center text-sm text-gray-500">Nada encontrado.</p>
            )}
            {groups.map((g) => (
              <div key={g.key} className="py-1">
                <p className="px-2 py-1 text-xs font-medium uppercase text-gray-500">{g.label}</p>
                {g.items.map((item) => {
                  index += 1;
                  const mine = index;
                  return (
                    <button
                      key={`${g.key}-${item.id}`}
                      type="button"
                      onMouseEnter={() => setActive(mine)}
                      onClick={() => choose(item.link)}
                      className={`block w-full rounded-md px-2 py-2 text-left ${active === mine ? 'bg-indigo-50' : 'hover:bg-gray-50'}`}
                    >
                      <span className="block truncate text-sm text-gray-900">{item.title}</span>
                      {item.subtitle && <span className="block truncate text-xs text-gray-500">{item.subtitle}</span>}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
