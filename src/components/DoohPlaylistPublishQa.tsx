import { useEffect, useRef, useState } from 'react';
import apiClient from '../lib/apiClient';
import { useInlineConfirm } from './DoohInlineConfirm';
import { useAuth } from '../contexts/AuthContext';
import { useProductAccess } from '../contexts/ProductAccessContext';
import { Button } from './ui/button';
import { useDoohPlaylistPublishCapabilities } from '../lib/useDoohPlaylistPublishCapabilities';
import { canPrepareReusablePlaylist, parseDoohPlaylistDetail, type DoohReusablePlaylistSummary } from '../lib/doohPlaylistCatalogContract';
import { canEditPlaylistDraft, draftStillCurrent, parsePlaylistDraft, playlistDraftError,
  type PlaylistDraftSnapshot } from '../lib/doohPlaylistDraftEditorContract';
import { parsePlaylistPublished, playlistPublishError, publishCasPayload, publishReviewReady } from '../lib/doohPlaylistPublishContract';

interface Props { companyId: string; playlist: DoohReusablePlaylistSummary; onChanged: () => void; standalone?: boolean }
// Existing QA UI restriction remains; the server capability is authoritative for every write.
const qaUiEnabled = import.meta.env.MODE === 'qa' && import.meta.env.VITE_DOOH_PLAYLIST_PUBLISH_QA_ENABLED === 'true';

/** D15C-05: QA-only immutable version registration; does NOT schedule or distribute to players. */
export function DoohPlaylistPublishQa({ companyId, playlist: selected, onChanged, standalone = false }: Props) {
  const { ask, confirmUi } = useInlineConfirm();
  const { user } = useAuth();
  const { snapshot } = useProductAccess();
  const roles = user?.roles ?? [];
  const access = snapshot?.modules.DOOH;
  const allowed = companyId === user?.companyId && canEditPlaylistDraft(companyId, snapshot?.companyId,
    access?.granted, access?.accessMode, roles);
  const contextKey = JSON.stringify([user?.id, user?.companyId, companyId, snapshot?.companyId,
    access?.granted, access?.accessMode, [...roles].sort()]);
  const backendPublishEnabled = useDoohPlaylistPublishCapabilities(companyId, contextKey, allowed);
  const publishUiEnabled = backendPublishEnabled && (import.meta.env.MODE !== 'qa' || qaUiEnabled);
  const playlistId = selected.id;
  const [draft, setDraft] = useState<PlaylistDraftSnapshot | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const requestKey = JSON.stringify([contextKey, playlistId, refresh]);
  const liveKey = useRef(requestKey);
  const write = useRef<AbortController | null>(null);
  liveKey.current = requestKey;

  useEffect(() => {
    write.current?.abort(); setDraft(null); setError(''); setNotice(''); setBusy(false);
  }, [contextKey]);
  useEffect(() => () => write.current?.abort(), []);
  useEffect(() => {
    setDraft(null); setNotice(''); setError('');
    if (!allowed || !playlistId) { setLoading(false); return; }
    const controller = new AbortController();
    const key = requestKey;
    setLoading(true);
    void apiClient.get<unknown>(`/dooh/playlists/${encodeURIComponent(playlistId)}/draft/items`, { signal: controller.signal })
      .then(({ data }) => {
        if (controller.signal.aborted || liveKey.current !== key) return;
        const next = parsePlaylistDraft(data, playlistId);
        if (!next) { setError('Não foi possível conferir a sequência. Atualize e tente de novo.'); return; }
        setDraft(next);
      }).catch((err: unknown) => {
        if (!controller.signal.aborted && liveKey.current === key) setError(playlistDraftError(err));
      }).finally(() => {
        if (!controller.signal.aborted && liveKey.current === key) setLoading(false);
      });
    return () => controller.abort();
  }, [allowed, playlistId, requestKey]);

  if (!allowed) return <p className="text-xs text-gray-600">Só administradores com acesso completo podem publicar.</p>;
  const canPublish = publishUiEnabled && canPrepareReusablePlaylist(selected) && publishReviewReady(draft) && !busy && !loading;
  const publishLabel = standalone ? 'Deixar playlist pronta' : 'Publicar sequência';

  async function publish() {
    if (!canPublish || !draft || !allowed || write.current) return;
    const before = draft;
    const payload = publishCasPayload(before);
    if (!payload) return;
    const key = liveKey.current;
    // F13: a summary box replaces typing "PUBLICAR"; the server still checks the exact draft before publishing.
    const question = standalone ? `Deixar "${selected.name}" pronta para usar?`
      : `Publicar "${selected.name}" (versão ${selected.currentVersion + 1})?`;
    const nextStep = standalone ? 'As mídias ficam salvas na playlist. Nenhuma tela será alterada.'
      : 'Escolha uma tela e confirme os horários quando quiser começar a exibir.';
    if (!await ask(`${question}\n${before.items.length} mídia(s). ${nextStep}`, publishLabel)
      || key !== liveKey.current || write.current) return;
    const controller = new AbortController();
    write.current = controller;
    const valid = () => !controller.signal.aborted && liveKey.current === key;
    setBusy(true); setError(''); setNotice('');
    try {
      const latest = await apiClient.get<unknown>(`/dooh/playlists/${encodeURIComponent(playlistId)}/draft/items`, { signal: controller.signal });
      if (!valid()) return;
      const fresh = parsePlaylistDraft(latest.data, playlistId);
      if (!fresh || !draftStillCurrent(before, fresh)) {
        setError('O rascunho foi modificado. Atualize e revise todos os itens.'); return;
      }
      const latestPlaylist = await apiClient.get<unknown>(`/dooh/playlists/${encodeURIComponent(playlistId)}`, { signal: controller.signal });
      if (!valid()) return;
      // Verify live summary without exposing raw API fields to the UI.
      const current = parseDoohPlaylistDetail(latestPlaylist.data, companyId, playlistId);
      if (!current || current.currentVersion !== selected.currentVersion || current.status !== 'ACTIVE' ||
          current.name !== selected.name) { setError('A sequência mudou. Atualize e confira de novo.'); return; }
      const { data } = await apiClient.post<unknown>(`/dooh/playlists/${encodeURIComponent(playlistId)}/publish-cas`, payload, { signal: controller.signal });
      if (!valid()) return;
      const receipt = parsePlaylistPublished(data, before, selected.currentVersion);
      if (!receipt) { setError('Resultado não confirmado. Consulte o histórico antes de repetir.'); return; }
      setNotice(standalone ? 'Playlist pronta para usar.' : `Versão ${receipt.publishedVersion} publicada. Ela ainda não foi enviada às TVs.`);
      setRefresh((n) => n + 1); onChanged();
    } catch (err: unknown) { if (valid()) setError(playlistPublishError(err)); }
    finally { if (write.current === controller) write.current = null; if (valid()) setBusy(false); }
  }

  return <section aria-label="Revisar e publicar sequência" className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/30 p-4">
    <h4 className="font-semibold text-gray-900">{standalone ? 'Preparar playlist para uso' : 'Publicar a sequência'}</h4>
    <p className="text-xs text-gray-600">{standalone ? 'Confira a ordem e a duração das mídias desta playlist.' : 'A ordem e a duração das mídias ficam salvas para usar depois na programação de uma tela.'}</p>
    <div className="flex flex-wrap gap-2 items-center">
      <p className="flex-1 text-sm font-medium break-words">{selected.name}</p>
      <Button type="button" variant="outline" disabled={busy || loading} onClick={() => setRefresh((n) => n + 1)}>Revisar novamente</Button>
    </div>
    {loading && <p role="status" className="text-sm text-gray-600">Buscando rascunho…</p>}
    {draft && <div className="space-y-2">
      <p className="text-sm text-gray-700">{draft.items.length} item(ns) · versão candidata {selected.currentVersion + 1}.</p>
      {!publishReviewReady(draft) && <p className="text-sm text-amber-800">{standalone ? 'Adicione mídias à playlist antes de deixá-la pronta.' : 'Adicione mídias prontas à sequência antes de publicar.'}</p>}
      <ol className="max-h-64 overflow-auto space-y-1">{draft.items.map((item) =>
        <li className="rounded-md border bg-white p-2 text-xs" key={item.id}>
          {item.position + 1}. Mídia · {(item.durationMs / 1000).toLocaleString('pt-BR')} s
        </li>)}</ol>
    </div>}
    <Button type="button" disabled={!canPublish} onClick={() => { void publish(); }}>{busy ? 'Salvando…' : publishLabel}</Button>
    {!publishUiEnabled && <p className="text-xs text-amber-800">A publicação não está liberada para a sua empresa.</p>}
    {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="text-sm text-green-800">{notice}</p>}
    {confirmUi}
  </section>;
}
