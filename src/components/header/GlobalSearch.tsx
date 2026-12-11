import { useEffect, useRef, useState } from 'react';
import { FileText, Loader2, MapPin, Megaphone, Receipt, Search, Users } from 'lucide-react';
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

type Scope = 'all' | 'clients' | 'proposals' | 'campaigns' | 'points' | 'invoices';
const SCOPES: Array<{ key: Scope; label: string; icon: typeof Search }> = [
  { key: 'all', label: 'Tudo', icon: Search },
  { key: 'clients', label: 'Clientes', icon: Users },
  { key: 'proposals', label: 'Propostas', icon: FileText },
  { key: 'campaigns', label: 'Campanhas', icon: Megaphone },
  { key: 'points', label: 'Pontos', icon: MapPin },
  { key: 'invoices', label: 'Faturas', icon: Receipt },
];
const GROUP_ICON: Record<string, typeof Search> = { clients: Users, proposals: FileText, campaigns: Megaphone, points: MapPin, invoices: Receipt };

/** Onda 3: busca global (Ctrl+K ou / para abrir). Busca em tudo por padrão ou em uma área escolhida. */
export function GlobalSearch() {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [groups, setGroups] = useState<SearchGroup[]>([]);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const [scope, setScope] = useState<Scope>('all');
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
        .get<{ groups: SearchGroup[] }>('/search', { params: { q: term, scope } })
        .then((res) => {
          if (mine !== seq.current) return;
          setGroups(Array.isArray(res.data?.groups) ? res.data.groups : []);
          setActive(0);
        })
        .catch(() => mine === seq.current && setGroups([]))
        .finally(() => mine === seq.current && setLoading(false));
    }, 250);
    return () => window.clearTimeout(t);
  }, [q, scope]);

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
  const scopeLabel = SCOPES.find((x) => x.key === scope)?.label.toLowerCase() ?? 'tudo';
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-500 hover:bg-gray-100 md:w-72 lg:w-96"
        aria-label="Buscar no painel"
      >
        <Search className="h-4 w-4 shrink-0" />
        <span className="hidden flex-1 truncate text-left md:inline">Buscar cliente, proposta, ponto...</span>
        <kbd className="hidden md:inline rounded border border-gray-300 bg-white px-1 text-xs text-gray-500">Ctrl K</kbd>
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-[12%] translate-y-0 gap-0 p-0 sm:max-w-2xl">
          <DialogTitle className="sr-only">Buscar no painel</DialogTitle>
          <DialogDescription className="sr-only">Digite pelo menos 2 letras.</DialogDescription>
          <div className="flex items-center gap-3 border-b px-5 py-4">
            <Search className="h-5 w-5 text-gray-400" />
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={scope === 'all' ? 'Buscar em todo o painel' : `Buscar em ${scopeLabel}`}
              className="flex-1 bg-transparent text-base outline-none"
              maxLength={80}
            />
            {loading && <Loader2 className="h-4 w-4 animate-spin text-gray-400" />}
          </div>
          <div className="flex flex-wrap gap-2 border-b px-5 py-3" role="tablist" aria-label="Onde buscar">
            {SCOPES.map((opt) => {
              const Icon = opt.icon;
              const on = scope === opt.key;
              return (
                <button
                  key={opt.key}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setScope(opt.key)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                    on ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {opt.label}
                </button>
              );
            })}
          </div>
          <div className="max-h-[60vh] overflow-y-auto p-3">
            {q.trim().length < 2 && (
              <div className="px-2 py-8 text-center text-sm text-gray-500">
                <p>Digite pelo menos 2 letras.</p>
                <p className="mt-1 text-xs">Dica: escolha uma área acima para ver mais resultados dela. Atalhos: Ctrl K ou /.</p>
              </div>
            )}
            {q.trim().length >= 2 && !loading && hits.length === 0 && (
              <p className="px-2 py-8 text-center text-sm text-gray-500">Nada encontrado{scope === 'all' ? '' : ` em ${scopeLabel}`}.</p>
            )}
            {groups.map((g) => {
              const GIcon = GROUP_ICON[g.key] ?? Search;
              return (
                <div key={g.key} className="py-1">
                  <div className="flex items-center justify-between px-2 py-1">
                    <p className="flex items-center gap-1.5 text-xs font-medium uppercase text-gray-500">
                      <GIcon className="h-3.5 w-3.5" />
                      {g.label}
                    </p>
                    {scope === 'all' && g.items.length >= 5 && (
                      <button type="button" onClick={() => setScope(g.key as Scope)} className="text-xs text-indigo-600 hover:underline">
                        Ver mais
                      </button>
                    )}
                  </div>
                  {g.items.map((item) => {
                    index += 1;
                    const mine = index;
                    return (
                      <button
                        key={`${g.key}-${item.id}`}
                        type="button"
                        onMouseEnter={() => setActive(mine)}
                        onClick={() => choose(item.link)}
                        className={`block w-full rounded-md px-3 py-2.5 text-left ${active === mine ? 'bg-indigo-50' : 'hover:bg-gray-50'}`}
                      >
                        <span className="block truncate text-sm font-medium text-gray-900">{item.title}</span>
                        {item.subtitle && <span className="block truncate text-xs text-gray-500">{item.subtitle}</span>}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
