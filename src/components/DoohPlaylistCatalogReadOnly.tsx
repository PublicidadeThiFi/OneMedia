import { useEffect, useRef, useState } from 'react';
import { doohFriendlyDate, doohFullDate } from '../lib/doohFriendlyDate';
import apiClient from '../lib/apiClient';
import { useAuth } from '../contexts/AuthContext';
import { useProductAccess } from '../contexts/ProductAccessContext';
import { Button } from './ui/button';
import { DoohPlaylistCreateRename } from './DoohPlaylistCreateRename';
import { DoohPlaylistDraftEditor } from './DoohPlaylistDraftEditor';
import { DoohPlaylistDraftReorder } from './DoohPlaylistDraftReorder';
import { DoohPlaylistPublishQa } from './DoohPlaylistPublishQa';
import { DoohPublishedVersionInspector } from './DoohPublishedVersionInspector';
import { canReadDoohPlaylists, canPrepareReusablePlaylist, doohPlaylistReadError, parseDoohReusablePlaylistCatalog,
  parseDoohPlaylistDetail, type DoohPlaylistDetail, type DoohReusablePlaylistSummary,
} from '../lib/doohPlaylistCatalogContract';

const dateText = (value: string) => doohFriendlyDate(value);
const versionStatusText = { DRAFT: 'Rascunho', PUBLISHED: 'Publicada', ARCHIVED: 'Arquivada' } as const;
const emptyCatalog: readonly DoohReusablePlaylistSummary[] = [];

/** D15C-01 — catálogo e detalhe de playlists, estritamente GET. Não cria agendas nem publica manifest. */
export function DoohPlaylistCatalogReadOnly({ standalone = false }: { standalone?: boolean } = {}) {
  const { user } = useAuth();
  const { snapshot } = useProductAccess();
  const roles = user?.roles ?? [];
  const companyId = user?.companyId ?? null;
  const mode = snapshot?.modules.DOOH.accessMode;
  const granted = snapshot?.modules.DOOH.granted;
  const allowed = canReadDoohPlaylists(companyId, snapshot?.companyId, granted, mode, roles);
  const contextKey = JSON.stringify([user?.id, companyId, snapshot?.companyId, granted, mode, [...roles].sort()]);
  const [refresh, setRefresh] = useState(0);
  const [selectedId, setSelectedId] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const [action, setAction] = useState<'list' | 'create' | 'edit' | 'order' | 'publish' | 'history'>('list');
  const [listing, setListing] = useState<{ key: string; items: DoohReusablePlaylistSummary[] } | null>(null);
  const [detail, setDetail] = useState<{ key: string; item: DoohPlaylistDetail } | null>(null);
  const [loading, setLoading] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState('');
  const [detailError, setDetailError] = useState('');
  const listKey = JSON.stringify([contextKey, refresh]);
  const detailKey = JSON.stringify([listKey, selectedId]);
  const currentDetailKey = useRef(detailKey);
  currentDetailKey.current = detailKey;

  useEffect(() => { setSelectedId(''); setAction('list'); setListing(null); setDetail(null); setError(''); setDetailError(''); }, [contextKey]);
  useEffect(() => {
    setListing(null); setDetail(null); setError('');
    if (!allowed || !companyId) { setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true);
    void apiClient.get<unknown>('/dooh/playlists/reusable', { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted) return;
        const projected = parseDoohReusablePlaylistCatalog(data, companyId);
        if (!projected) { setError('Não foi possível confirmar o catálogo de playlists. Tente novamente.'); return; }
        setListing({ key: listKey, items: projected });
      }).catch((err: unknown) => { if (!controller.signal.aborted) setError(doohPlaylistReadError(err, 'catalog')); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [allowed, companyId, listKey]);

  const entries = listing?.key === listKey ? listing.items : null;
  const selectedEntry = entries?.find((entry) => entry.id === selectedId);
  const selectedExists = Boolean(selectedEntry);
  useEffect(() => {
    setDetail(null); setDetailError('');
    if (!allowed || !companyId || !selectedId || !selectedExists || action !== 'history') { setDetailLoading(false); return; }
    const controller = new AbortController();
    setDetailLoading(true);
    void apiClient.get<unknown>(`/dooh/playlists/${encodeURIComponent(selectedId)}`, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted || currentDetailKey.current !== detailKey) return;
        const projected = parseDoohPlaylistDetail(data, companyId, selectedId);
        if (!projected) { setDetailError('Não foi possível abrir esta sequência. Tente novamente.'); return; }
        setDetail({ key: detailKey, item: projected });
      }).catch((err: unknown) => {
        if (!controller.signal.aborted && currentDetailKey.current === detailKey)
          setDetailError(doohPlaylistReadError(err));
      }).finally(() => { if (!controller.signal.aborted && currentDetailKey.current === detailKey) setDetailLoading(false); });
    return () => controller.abort();
  }, [allowed, companyId, selectedId, selectedExists, detailKey, action]);

  if (!allowed) return <div className="rounded-xl border border-gray-200 bg-gray-50 p-5 text-sm text-gray-600">
    Seu perfil não tem acesso às sequências. Peça acesso a um administrador.
  </div>;
  const selected = detail?.key === detailKey && selectedExists ? detail.item : null;
  return <section aria-label="Listas de exibição DOOH" className="space-y-4 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
    <div className={`flex flex-wrap items-start gap-3 ${standalone ? 'justify-end' : 'justify-between'}`}>
      <div className={standalone ? 'sr-only' : 'space-y-1'}>
        <h2 className={standalone ? 'sr-only' : 'text-lg font-bold text-gray-900'}>{standalone ? 'Minhas playlists' : 'Minhas sequências'}</h2>
        {!standalone && <p className="text-sm text-gray-600">Monte uma sequência de mídias e publique. Depois escolha os horários e as telas em “Horários e telas”.</p>}
        
      </div>
      <div className="flex flex-wrap gap-2"><Button type="button" variant="ghost" disabled={loading} onClick={() => setRefresh((n) => n + 1)}>↻ Atualizar</Button><Button type="button" onClick={() => setAction('create')}>{standalone ? '+ Criar playlist' : '+ Criar sequência'}</Button></div>
    </div>
    {/* F13: no third level of tabs; each row has its own actions. */}
    {action !== 'list' && <Button type="button" variant="ghost" size="sm" onClick={() => { setAction('list'); setSelectedId(''); }}>← {standalone ? 'Voltar às playlists' : 'Voltar às sequências'}</Button>}
    {entries?.length === 100 && <p className="text-xs text-gray-600">Mostrando as 100 {standalone ? 'playlists' : 'sequências'} mais recentes.</p>}
    <details className="text-xs text-gray-600"><summary className="cursor-pointer">Como funciona</summary>
      <p className="mt-1">{standalone ? 'Adicione mídias, organize a ordem e deixe a playlist pronta. Ao programar uma tela, escolha “Usar playlist pronta”. Aqui você organiza e salva playlists independentes. Para escolher onde e quando exibir, abra Programação no menu.' : 'Publicar uma sequência deixa ela pronta para usar. Ela só vai para as TVs depois que você escolher horários e telas.'}</p>
    </details>
    {successMessage && <p role="status" className="rounded-xl bg-indigo-50 p-3 text-sm text-indigo-900">{successMessage}</p>}
    {loading && <p role="status" className="text-sm text-gray-600">Carregando sequências…</p>}
    {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {entries && <>
      {action === 'list' && <p className="text-xs text-gray-600">{entries.length} {standalone ? (entries.length === 1 ? 'playlist' : 'playlists') : (entries.length === 1 ? 'sequência' : 'sequências')}.</p>}
      {action !== 'list' ? null : entries.length === 0 ? <p className="rounded-md bg-gray-50 p-3 text-sm text-gray-600">{standalone ? 'Nenhuma playlist criada.' : 'Nenhuma sequência ainda. Comece em Criar sequência.'}</p> :
        <div className="overflow-x-auto"><table className="w-full min-w-[680px] text-left text-sm">
          <thead className="border-b bg-gray-50"><tr><th className="p-3">{standalone ? 'Playlist' : 'Sequência'}</th><th className="p-3">Situação</th><th className="p-3">Atualizada</th><th className="p-3 text-right">Ações</th></tr></thead>
          <tbody>{entries.map((playlist) => <tr key={playlist.id} className="border-b text-gray-700">
            <td className="p-3 break-words font-medium">{playlist.name}</td>
            <td className="p-3">{(() => { const st = playlist.status !== 'ACTIVE' ? { t: 'Arquivada', c: 'bg-gray-100 text-gray-700 ring-gray-200' } : playlist.currentVersion === 0 ? { t: standalone ? 'Rascunho' : 'Ainda não publicada', c: 'bg-gray-100 text-gray-700 ring-gray-200' } : playlist.hasDraftChanges ? { t: 'Com alterações no rascunho', c: 'bg-amber-50 text-amber-800 ring-amber-200' } : { t: standalone ? 'Pronta para usar' : 'Publicada', c: 'bg-emerald-50 text-emerald-800 ring-emerald-200' }; return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ring-1 ${st.c}`}>{st.t}</span>; })()}</td>
            <td className="p-3" title={doohFullDate(playlist.updatedAt)}>{dateText(playlist.updatedAt)}</td>
            <td className="p-3"><div className="flex flex-wrap justify-end gap-2">
              {playlist.status === 'ACTIVE' && <Button type="button" variant="outline" size="sm" aria-label={`Editar ${playlist.name}`} onClick={() => { setSelectedId(playlist.id); setAction('edit'); setSuccessMessage(''); }}>Editar</Button>}
              {playlist.status === 'ACTIVE' && canPrepareReusablePlaylist(playlist) && <Button type="button" size="sm" aria-label={`${standalone ? 'Deixar pronta' : 'Publicar'} ${playlist.name}`} onClick={() => { setSelectedId(playlist.id); setAction('publish'); setSuccessMessage(''); }}>{standalone ? 'Deixar pronta' : 'Publicar'}</Button>}
              <Button type="button" variant="ghost" size="sm" aria-label={`Versões de ${playlist.name}`} onClick={() => { setSelectedId(playlist.id); setAction('history'); setSuccessMessage(''); }}>Versões</Button>
            </div></td>
          </tr>)}</tbody>
        </table></div>}
    </>}
    {action === 'create' && companyId && <DoohPlaylistCreateRename companyId={companyId} playlists={entries ?? emptyCatalog}
      catalogAvailable={entries !== null} onChanged={() => setRefresh((n) => n + 1)} />}
    {action === 'edit' && entries && companyId && <div className="space-y-4">
      <DoohPlaylistDraftEditor companyId={companyId} playlists={entries} initialPlaylistId={selectedId} onChanged={() => { setRefresh((n) => n + 1); setSuccessMessage(standalone ? 'Mídias atualizadas. Ajuste a ordem e depois clique em Deixar pronta.' : 'Mídias atualizadas. Ajuste a ordem abaixo e depois publique.'); }} />
      <DoohPlaylistDraftReorder companyId={companyId} playlists={entries} initialPlaylistId={selectedId} onChanged={() => setRefresh((n) => n + 1)} />
      {selectedEntry && <Button type="button" disabled={!canPrepareReusablePlaylist(selectedEntry)} onClick={() => setAction('publish')}>{standalone ? 'Deixar pronta' : 'Continuar para publicar'}</Button>}
    </div>}
    {action === 'publish' && selectedEntry && companyId && (canPrepareReusablePlaylist(selectedEntry)
      ? <DoohPlaylistPublishQa key={selectedEntry.id} companyId={companyId} playlist={selectedEntry} standalone={standalone} onChanged={() => { setRefresh((n) => n + 1); setAction('list'); setSuccessMessage(standalone ? 'Playlist pronta para usar.' : 'Sequência publicada. Agora escolha horários e telas.'); }} />
      : <p role="status" className="text-sm text-gray-600">Não há alterações para deixar prontas nesta playlist.</p>)}
    {action === 'history' && !selectedExists && <p className="rounded-xl bg-gray-50 p-4 text-sm text-gray-600">Volte ao catálogo para escolher uma playlist e consultar as versões.</p>}
    {action === 'history' && selectedExists && <div className="space-y-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-semibold text-gray-900">Versões da sequência</h4>
</div>
      {detailLoading && <p role="status" className="text-sm text-gray-600">Consultando versões…</p>}
      {detailError && <p role="alert" className="text-sm text-red-800">{detailError}</p>}
      {selected && <>
        <p className="text-sm text-gray-700">{selected.name} · {selected.totalVersions} versão(ões) registrada(s).</p>
        {selected.versionsTruncated && <p className="text-xs text-amber-800">Exibindo as 50 versões mais recentes; histórico completo não está paginado.</p>}
        {selected.versions.length === 0 ? <p className="text-sm text-gray-600">Nenhuma versão retornada.</p> :
          <ul className="space-y-2">{selected.versions.map((v) => <li key={v.id} className="rounded-lg border border-gray-200 bg-white p-3 text-xs text-gray-700">
            <p className="font-medium">Versão {v.version} · {versionStatusText[v.status]} · {v.itemCount} item(ns)</p>
            <p>Criada em {dateText(v.createdAt)}{v.publishedAt ? ` · publicada em ${dateText(v.publishedAt)}` : ''}</p>
            {!standalone && v.status === 'PUBLISHED' && <a className="mt-2 inline-flex rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white hover:bg-indigo-700"
              href={`/app/dooh/scheduling?ux=agendas&playlistId=${encodeURIComponent(selected.id)}&versionId=${encodeURIComponent(v.id)}`}>Definir horários e telas</a>}
            {v.checksumPrefix && <details className="mt-2"><summary className="cursor-pointer">Detalhes técnicos</summary><p>Checksum registrado: {v.checksumPrefix}… (não verificado contra conteúdo)</p></details>}
          </li>)}</ul>}
        {companyId && <DoohPublishedVersionInspector companyId={companyId} detail={selected} />}
      </>}
    </div>}
  </section>;
}
