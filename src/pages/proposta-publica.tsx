import { useEffect, useMemo, useRef, useState } from 'react';
import { publicApiClient } from '../lib/apiClient';
import { PublicDepositSection } from '../components/proposals/PublicDepositSection';
import {
  SIGNATURE_TERMS_SHORT,
  formatDocument,
  formatSignedAt,
  onlyDigits,
  signFormProblem,
  type ProposalSignature,
} from '../lib/proposalSignature';

type PublicProposal = {
  id: string;
  publicHash: string;
  status: string;
  title: string;
  clientName?: string | null;
  responsibleUserName?: string | null;
  startDate?: string | null;
  endDate?: string | null;
  totalAmount: number;
  discountAmount?: number | null;
  discountPercent?: number | null;
  conditionsText?: string | null;
  notes?: string | null;
  validUntil?: string | null;
  messagesCount?: number | null;
  itemsCount?: number | null;
  signature?: ProposalSignature | null;
  items?: Array<{
    id: string;
    description?: string | null;
    mediaUnitId?: string | null;
    productId?: string | null;
    startDate?: string | null;
    endDate?: string | null;
    quantity?: number | null;
    unitPrice?: number | null;
    totalPrice?: number | null;
    decisionStatus?: 'PENDING' | 'ACCEPTED' | 'REJECTED' | null;
    product?: { id: string; name?: string | null } | null;
    mediaUnit?: {
      id: string;
      label?: string | null;
      mediaPointId?: string | null;
      dailyImpressions?: number | null;
      audienceSource?: string | null;
    } | null;
  }>;
  createdAt: string;
  updatedAt: string;
  client?: {
    companyName?: string | null;
    contactName?: string | null;
    email?: string | null;
  } | null;
};

export default function PropostaPublica() {
  const publicHash = useMemo(() => {
    // rota: /p/:hash
    const parts = window.location.pathname.split('/').filter(Boolean);
    const idx = parts.findIndex((p) => p === 'p');
    return idx >= 0 ? parts[idx + 1] : parts[1];
  }, []);


  const messageToken = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('m');
  }, []);

  const decisionToken = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('t');
  }, []);

  const [proposal, setProposal] = useState<PublicProposal | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [signerName, setSignerName] = useState('');
  const [signerEmail, setSignerEmail] = useState('');
  const [signerDocument, setSignerDocument] = useState('');
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [comment, setComment] = useState('');

  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Media decisions (public portal) — media items only.
  const [decisionSavingId, setDecisionSavingId] = useState<string | null>(null);
  const [decisionSaveError, setDecisionSaveError] = useState<string | null>(null);

  const [messages, setMessages] = useState<any[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [messagesError, setMessagesError] = useState<string | null>(null);
  const [messageText, setMessageText] = useState('');
  const [messageSending, setMessageSending] = useState(false);
  const [messageSendError, setMessageSendError] = useState<string | null>(null);

  const [portalName, setPortalName] = useState('');
  const [portalContact, setPortalContact] = useState('');

  const messagesBoxRef = useRef<HTMLDivElement | null>(null);
  const latestMessagesRef = useRef<any[]>([]);
  latestMessagesRef.current = messages;
  const messagesInFlightRef = useRef(false);

  const getErrorMessage = (error: any, fallback: string) => {
    return (
      error?.response?.data?.message ||
      error?.response?.data?.error ||
      error?.message ||
      fallback
    );
  };

  const publicApiBase = String(publicApiClient.defaults.baseURL || '').replace(/\/$/, '');

  const buildPublicApiUrl = (path: string) => {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    if (!publicApiBase) return normalizedPath;
    if (/^https?:\/\//i.test(publicApiBase)) return `${publicApiBase}${normalizedPath}`;
    return `${publicApiBase}${normalizedPath}`;
  };

  const canDecide = !!decisionToken;

  useEffect(() => {
    // Prefill do portal (se existir)
    try {
      const name = localStorage.getItem(`portal_name_${publicHash}`);
      const contact = localStorage.getItem(`portal_contact_${publicHash}`);
      if (name) setPortalName(name);
      if (contact) setPortalContact(contact);
    } catch {
      // ignore
    }
  }, [publicHash]);

  useEffect(() => {
    const run = async () => {
      try {
        setLoading(true);
        setLoadError(null);

        if (!publicHash) throw new Error('Link inválido (hash ausente).');

        const res = await publicApiClient.get(`/public/proposals/${encodeURIComponent(publicHash)}`);
        setProposal(res.data);
      } catch (e: any) {
        setLoadError(getErrorMessage(e, 'Erro ao carregar proposta'));
        setProposal(null);
      } finally {
        setLoading(false);
      }
    };

    run();
  }, [publicHash]);

  const fetchPortalMessages = async (opts?: { silent?: boolean }) => {
    try {
      if (!publicHash) return;
      if (messagesInFlightRef.current) return;
      messagesInFlightRef.current = true;
      if (!opts?.silent) {
        setMessagesLoading(true);
        setMessagesError(null);
      }

      const box = messagesBoxRef.current;
      const wasNearBottom = box
        ? box.scrollHeight - box.scrollTop - box.clientHeight < 60
        : true;

      const res = await publicApiClient.get(
        `/public/proposals/${encodeURIComponent(publicHash)}/messages`
      );

      const next = Array.isArray(res.data) ? res.data : [];
      setMessages(next);

      // Mantém a conversa "ancorada" no final quando o usuário já está no fim.
      requestAnimationFrame(() => {
        const el = messagesBoxRef.current;
        if (el && wasNearBottom) {
          el.scrollTop = el.scrollHeight;
        }
      });
    } catch (e: any) {
      // Evita "piscar" erro durante polling quando já existe conteúdo
      if (!opts?.silent || latestMessagesRef.current.length === 0) {
        setMessagesError(getErrorMessage(e, 'Erro ao carregar mensagens'));
      }
    } finally {
      messagesInFlightRef.current = false;
      if (!opts?.silent) setMessagesLoading(false);
    }
  };

  // Primeira carga de mensagens
  useEffect(() => {
    fetchPortalMessages({ silent: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicHash]);

  // Polling para atualizar mensagens automaticamente (sem precisar dar refresh)
  useEffect(() => {
    if (!publicHash) return;
    const id = window.setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
      fetchPortalMessages({ silent: true });
    }, 3000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [publicHash]);

  const handleApprove = async () => {
    try {
      setActionLoading(true);
      setActionError(null);
      setActionSuccess(null);

      if (!decisionToken) throw new Error('Token ausente.');

      const problem = signFormProblem({ name: signerName, document: signerDocument, accept: acceptTerms });
      if (problem) {
        setActionError(problem);
        return;
      }

      const res = await publicApiClient.post(`/public/proposals/${encodeURIComponent(publicHash)}/approve`, {
        token: decisionToken,
        signerName: signerName.trim(),
        signerEmail: signerEmail.trim(),
        signerDocument: onlyDigits(signerDocument),
        acceptTerms: true,
        comment: comment.trim(),
      });

      setActionSuccess('Proposta aprovada e assinada eletronicamente.');
      const updated = res?.data as PublicProposal | undefined;
      setProposal((prev) =>
        prev ? { ...prev, status: 'APROVADA', signature: updated?.signature ?? prev.signature ?? null } : prev,
      );
    } catch (e: any) {
      setActionError(getErrorMessage(e, 'Erro ao aprovar'));
    } finally {
      setActionLoading(false);
    }
  };

  const handleReject = async () => {
    try {
      setActionLoading(true);
      setActionError(null);
      setActionSuccess(null);

      if (!decisionToken) throw new Error('Token ausente.');

      await publicApiClient.post(`/public/proposals/${encodeURIComponent(publicHash)}/reject`, {
        token: decisionToken,
        signerName: signerName.trim(),
        signerEmail: signerEmail.trim(),
        comment: comment.trim(),
      });

      setActionSuccess('Proposta rejeitada.');
      setProposal((prev) => (prev ? { ...prev, status: 'REPROVADA' } : prev));
    } catch (e: any) {
      setActionError(getErrorMessage(e, 'Erro ao rejeitar'));
    } finally {
      setActionLoading(false);
    }
  };

  const upsertMediaDecision = async (proposalItemId: string, decisionStatus: 'ACCEPTED' | 'REJECTED') => {
    try {
      setDecisionSavingId(proposalItemId);
      setDecisionSaveError(null);

      if (!decisionToken) throw new Error('Token ausente.');

      const res = await publicApiClient.post(
        `/public/proposals/${encodeURIComponent(publicHash)}/media-decisions`,
        {
          token: decisionToken,
          decisions: [{ proposalItemId, decisionStatus }],
          signerName: (portalName || signerName).trim() || undefined,
          signerEmail: (portalContact || signerEmail).trim() || undefined,
          comment: comment.trim() || undefined,
        }
      );

      setProposal(res.data);
    } catch (e: any) {
      setDecisionSaveError(getErrorMessage(e, 'Erro ao salvar decisão'));
    } finally {
      setDecisionSavingId(null);
    }
  };

  const handleSendPortalMessage = async () => {
    if (!messageToken) return;
    if (!publicHash) return;

    const name = (portalName || signerName).trim();
    const contact = (portalContact || signerEmail).trim();
    const text = messageText.trim();

    setMessageSendError(null);

    if (!name) {
      setMessageSendError('Informe seu nome para enviar a mensagem.');
      return;
    }
    if (!contact) {
      setMessageSendError('Informe seu e-mail (ou contato) para enviar a mensagem.');
      return;
    }
    if (!text) {
      setMessageSendError('Escreva uma mensagem.');
      return;
    }

    try {
      setMessageSending(true);

      try {
        localStorage.setItem(`portal_name_${publicHash}`, name);
        localStorage.setItem(`portal_contact_${publicHash}`, contact);
      } catch {
        // ignore
      }

      await publicApiClient.post(`/public/proposals/${encodeURIComponent(publicHash)}/messages`, {
        token: messageToken,
        senderName: name,
        senderContact: contact,
        contentText: text,
      });

      setMessageText('');

      // refresh (silencioso) — a página também faz polling
      fetchPortalMessages({ silent: true });
    } catch (e: any) {
      setMessageSendError(getErrorMessage(e, 'Erro ao enviar mensagem'));
    } finally {
      setMessageSending(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-gray-600">Carregando proposta...</div>
      </div>
    );
  }

  if (loadError || !proposal) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white rounded-2xl shadow-sm p-6">
          <h1 className="text-xl font-semibold text-gray-900">Proposta indisponível</h1>
          <p className="text-gray-600 mt-2">{loadError || 'Não foi possível carregar a proposta.'}</p>
        </div>
      </div>
    );
  }

  const fmtCurrency = (value?: number | null) => {
    if (typeof value !== 'number' || Number.isNaN(value)) return '—';
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  };

  const fmtDate = (value?: string | null) => {
    if (!value) return '—';
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR');
  };

  const fmtDateTime = (value?: string | null) => {
    if (!value) return '—';
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? '—' : d.toLocaleString('pt-BR');
  };

  const items = Array.isArray(proposal.items) ? proposal.items : [];

  const mediaItems = items.filter((it) => !!it.mediaUnitId);
  const activeItems = items.filter((it) => {
    if (!it.mediaUnitId) return true; // products/services are always included
    const st = String((it as any).decisionStatus || 'PENDING').toUpperCase();
    return st !== 'REJECTED';
  });

  const mediaStats = mediaItems.reduce(
    (acc, it) => {
      const st = String((it as any).decisionStatus || 'PENDING').toUpperCase();
      if (st === 'REJECTED') acc.rejected += 1;
      else if (st === 'ACCEPTED') acc.accepted += 1;
      else acc.pending += 1;
      return acc;
    },
    { accepted: 0, rejected: 0, pending: 0 }
  );

  const clientName =
    proposal.clientName || proposal.client?.companyName || proposal.client?.contactName || 'Cliente';

  const fmtQuantity = (value?: number | null) => {
    if (typeof value !== 'number' || Number.isNaN(value)) return '—';
    return String(value);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-6 py-10 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-gray-900">{proposal.title || 'Proposta'}</h1>
            <p className="text-gray-600 mt-1">Para: {clientName}</p>
          </div>

          <div className="flex flex-col items-end gap-2">
                      <span
                        className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-medium ${
                          proposal.status === 'APROVADA'
                            ? 'bg-green-100 text-green-800'
                            : proposal.status === 'REPROVADA'
                            ? 'bg-red-100 text-red-800'
                            : 'bg-yellow-100 text-yellow-800'
                        }`}
                      >
                        {proposal.status}
                      </span>
            <a
              className="inline-flex items-center justify-center rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50"
              // Use the shorter /pdf alias for maximum compatibility across proxies/rewrite setups.
              href={buildPublicApiUrl(`/public/proposals/${publicHash}/pdf`)}
              target="_blank"
              rel="noreferrer"
            >
              Baixar proposta (PDF)
            </a>
          </div>
        </div>

        {/* Detalhes */}
        <div className="bg-white rounded-2xl shadow-sm p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <p className="text-xs text-gray-500">Valor total</p>
              <p className="text-lg font-semibold text-gray-900">{fmtCurrency(proposal.totalAmount)}</p>
              {typeof proposal.discountAmount === 'number' && proposal.discountAmount > 0 ? (
                <p className="text-sm text-green-700">
                  Desconto: -{fmtCurrency(proposal.discountAmount)}
                  {proposal.discountPercent ? ` (${proposal.discountPercent}%)` : ''}
                </p>
              ) : proposal.discountPercent ? (
                <p className="text-sm text-green-700">Desconto: -{proposal.discountPercent}%</p>
              ) : null}
            </div>

            <div>
              <p className="text-xs text-gray-500">Validade</p>
              <p className="text-gray-900">{fmtDate(proposal.validUntil)}</p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Responsável</p>
              <p className="text-gray-900">{proposal.responsibleUserName || '—'}</p>
            </div>

            <div>
              <p className="text-xs text-gray-500">Período</p>
              <p className="text-gray-900">
                {fmtDate(proposal.startDate)} {proposal.endDate ? `— ${fmtDate(proposal.endDate)}` : ''}
              </p>
            </div>

            <div className="sm:col-span-2">
              <p className="text-xs text-gray-500">Condições</p>
              <p className="text-gray-900 whitespace-pre-wrap">{proposal.conditionsText || '—'}</p>
            </div>

            <div className="sm:col-span-2">
              <p className="text-xs text-gray-500">Observações</p>
              <p className="text-gray-900 whitespace-pre-wrap">{proposal.notes || '—'}</p>
            </div>

            {activeItems.length > 0 && (
              <div className="sm:col-span-2">
                <p className="text-xs text-gray-500">Itens</p>
                <div className="mt-2 divide-y divide-gray-200 rounded-xl border border-gray-100">
                  {activeItems.map((it) => {
                    const title = it.product?.name || it.mediaUnit?.label || it.description || 'Item';
                    const subtitle =
                      it.description && (it.product?.name || it.mediaUnit?.label) && it.description.trim() !== String(it.product?.name || it.mediaUnit?.label).trim() ? it.description : null;
                    return (
                      <div key={it.id} className="p-3 flex items-start justify-between gap-4">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">{title}</p>
                          {subtitle ? (
                            <p className="text-xs text-gray-600 mt-0.5 whitespace-pre-wrap">{subtitle}</p>
                          ) : null}
                          <p className="text-[11px] text-gray-500 mt-1">
                            {fmtDate(it.startDate)} {it.endDate ? `— ${fmtDate(it.endDate)}` : ''}
                          </p>
                          {typeof it.mediaUnit?.dailyImpressions === 'number' && it.mediaUnit.dailyImpressions > 0 ? (
                            <p className="text-[11px] text-gray-600 mt-0.5" title={it.mediaUnit.audienceSource || undefined}>
                              Audiência estimada: {it.mediaUnit.dailyImpressions.toLocaleString('pt-BR')} impactos por dia
                            </p>
                          ) : null}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm text-gray-900">x{fmtQuantity(it.quantity ?? 1)}</p>
                          {typeof it.totalPrice === 'number' ? (() => {
                            const qty = typeof it.quantity === 'number' ? it.quantity : 1;
                            const unit = typeof it.unitPrice === 'number' ? it.unitPrice : 0;
                            const baseTotal = qty * unit;
                            const finalTotal = it.totalPrice;
                            const discountValue = Math.max(0, baseTotal - finalTotal);
                            const dPct = (it as any).discountPercent;
                            const dAmt = (it as any).discountAmount;
                            const label = dPct ? `${dPct}%` : dAmt ? `R$ ${fmtCurrency(dAmt)}` : null;
                            return (
                              <>
                                <p className="text-sm font-semibold text-gray-900">{fmtCurrency(finalTotal)}</p>
                                {discountValue > 0 ? (
                                  <p className="text-[11px] text-red-600">-{fmtCurrency(discountValue)}{label ? ` (${label})` : ''}</p>
                                ) : null}
                              </>
                            );
                          })() : null}
                          {typeof it.unitPrice === 'number' ? (
                            <p className="text-[11px] text-gray-500">{fmtCurrency(it.unitPrice)} / un</p>
                          ) : null}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Portal de mensagens */}
        <div className="bg-white rounded-2xl shadow-sm p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Mensagens</h2>
              <p className="text-sm text-gray-600 mt-1">Converse com a equipe responsável por esta proposta.</p>
            </div>
            {!messageToken && (
              <div className="text-xs text-gray-500 text-right">
                Somente leitura
                <div>Peça à equipe o link com permissão de mensagens.</div>
              </div>
            )}
          </div>

          <div className="mt-4">
            {messagesLoading ? (
              <div className="text-sm text-gray-500">Carregando mensagens…</div>
            ) : messagesError ? (
              <div className="text-sm text-red-600">{messagesError}</div>
            ) : messages.length === 0 ? (
              <div className="text-sm text-gray-500">Nenhuma mensagem ainda.</div>
            ) : (
              <div ref={messagesBoxRef} className="max-h-80 overflow-y-auto space-y-3 rounded-xl bg-gray-50 p-4">
                {messages.map((m: any) => {
                  const isClient = m?.senderType === 'CLIENTE' || m?.direction === 'IN';
                  return (
                    <div key={m.id} className={`flex ${isClient ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className={`max-w-[85%] rounded-2xl px-4 py-2 text-sm ${
                          isClient ? 'bg-indigo-600 text-white' : 'bg-white border border-gray-200 text-gray-900'
                        }`}
                      >
                        <div className="text-[11px] opacity-80 mb-1">
                          {m?.senderName || (isClient ? 'Cliente' : 'Equipe')}
                        </div>
                        <div className="whitespace-pre-wrap">{m.contentText}</div>
                        <div className="text-[10px] opacity-70 mt-1">
                          {m.createdAt ? new Date(m.createdAt).toLocaleString('pt-BR') : ''}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {messageToken ? (
            <div className="mt-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-gray-500">Seu nome</label>
                  <input
                    className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                    value={portalName}
                    onChange={(e) => setPortalName(e.target.value)}
                    placeholder="Ex.: João Silva"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500">Seu e-mail (ou contato)</label>
                  <input
                    className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                    value={portalContact}
                    onChange={(e) => setPortalContact(e.target.value)}
                    placeholder="Ex.: joao@email.com"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-gray-500">Mensagem</label>
                <textarea
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm min-h-[96px]"
                  value={messageText}
                  onChange={(e) => setMessageText(e.target.value)}
                  placeholder="Escreva sua mensagem…"
                />
              </div>

              {messageSendError && <div className="text-sm text-red-600">{messageSendError}</div>}

              <button
                className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                onClick={handleSendPortalMessage}
                disabled={messageSending}
              >
                {messageSending ? 'Enviando…' : 'Enviar mensagem'}
              </button>
            </div>
          ) : null}
        </div>

        {/* Assinatura eletrônica */}
        {proposal.signature && (
          <div className="bg-white rounded-2xl shadow-sm p-6 border border-green-200">
            <h2 className="text-lg font-semibold text-gray-900">Assinada eletronicamente</h2>
            <p className="text-sm text-gray-700 mt-1">
              Por <span className="font-medium">{proposal.signature.signerName}</span> ({proposal.signature.signerDocument})
              em {formatSignedAt(proposal.signature.signedAt)}.
            </p>
            <p className="text-xs text-gray-500 mt-2 break-all">
              Código de verificação {proposal.signature.verificationCode} · hash {proposal.signature.contentHash.slice(0, 16)}…
            </p>
            <div className="mt-3 flex flex-col sm:flex-row gap-2">
              <a
                className="inline-flex items-center justify-center rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50"
                href={buildPublicApiUrl(`/public/proposals/${publicHash}/signature.pdf`)}
                target="_blank"
                rel="noreferrer"
              >
                Baixar comprovante (PDF)
              </a>
              <a
                className="inline-flex items-center justify-center rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm font-medium text-gray-900 hover:bg-gray-50"
                href={`/verificar/${encodeURIComponent(proposal.signature.verificationCode)}`}
                target="_blank"
                rel="noreferrer"
              >
                Verificar assinatura
              </a>
            </div>
          </div>
        )}

        {/* Sinal por Pix (só quando o exibidor ligou) */}
        <PublicDepositSection
          publicHash={publicHash}
          proposalStatus={proposal.status}
          defaultName={signerName || proposal.signature?.signerName || ''}
          defaultDocument={signerDocument}
        />

        {/* Decisão (aprovar/rejeitar) */}
        {canDecide && proposal.status !== 'APROVADA' && proposal.status !== 'REPROVADA' && (
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <h2 className="text-lg font-semibold text-gray-900">Ação</h2>
            <p className="text-sm text-gray-600 mt-1">
              Você recebeu um link com permissão para <span className="font-medium">aprovar</span> ou <span className="font-medium">rejeitar</span> esta proposta.
            </p>

            {mediaItems.length > 0 && (
              <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4">
                <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-gray-900">Decisão por ponto de mídia</h3>
                    <p className="text-xs text-gray-600 mt-1">
                      Escolha <span className="font-medium">Aceito</span> ou <span className="font-medium">Recuso</span> para cada ponto de mídia.
                      Produtos/Serviços não entram nessa decisão.
                    </p>
                  </div>
                  <div className="text-xs text-gray-600">
                    <span className="font-medium text-green-700">Aceitos:</span> {mediaStats.accepted} •{' '}
                    <span className="font-medium text-red-700">Recusados:</span> {mediaStats.rejected} •{' '}
                    <span className="font-medium text-gray-700">Pendentes:</span> {mediaStats.pending}
                  </div>
                </div>

                {decisionSaveError && <div className="mt-3 text-sm text-red-600">{decisionSaveError}</div>}

                <div className="mt-3 divide-y divide-gray-200 rounded-xl border border-gray-200 bg-white">
                  {mediaItems.map((it) => {
                    const title = it.mediaUnit?.label || it.description || 'Ponto de mídia';
                    const st = String((it as any).decisionStatus || 'PENDING').toUpperCase();
                    const isAccepted = st === 'ACCEPTED';
                    const isRejected = st === 'REJECTED';
                    const saving = decisionSavingId === it.id;

                    return (
                      <div key={it.id} className="p-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-gray-900 truncate">{title}</p>
                          <p className="text-[11px] text-gray-500 mt-0.5">
                            {fmtDate(it.startDate)} {it.endDate ? `— ${fmtDate(it.endDate)}` : ''}
                          </p>
                          {typeof it.totalPrice === 'number' ? (
                            <p className="text-xs text-gray-700 mt-1">Total: {fmtCurrency(it.totalPrice)}</p>
                          ) : null}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`hidden sm:inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${
                              isRejected
                                ? 'bg-red-100 text-red-800'
                                : isAccepted
                                ? 'bg-green-100 text-green-800'
                                : 'bg-yellow-100 text-yellow-800'
                            }`}
                          >
                            {isRejected ? 'RECUSADO' : isAccepted ? 'ACEITO' : 'PENDENTE'}
                          </span>

                          <button
                            className={`inline-flex items-center justify-center rounded-xl px-3 py-2 text-sm font-medium border disabled:opacity-50 ${
                              isAccepted
                                ? 'bg-green-600 text-white border-green-600'
                                : 'bg-white text-gray-900 border-gray-200 hover:bg-green-50'
                            }`}
                            onClick={() => upsertMediaDecision(it.id, 'ACCEPTED')}
                            disabled={saving || actionLoading || proposal.status === 'APROVADA' || proposal.status === 'REPROVADA'}
                          >
                            {saving && isAccepted ? 'Salvando…' : 'Aceito'}
                          </button>

                          <button
                            className={`inline-flex items-center justify-center rounded-xl px-3 py-2 text-sm font-medium border disabled:opacity-50 ${
                              isRejected
                                ? 'bg-red-600 text-white border-red-600'
                                : 'bg-white text-gray-900 border-gray-200 hover:bg-red-50'
                            }`}
                            onClick={() => upsertMediaDecision(it.id, 'REJECTED')}
                            disabled={saving || actionLoading || proposal.status === 'APROVADA' || proposal.status === 'REPROVADA'}
                          >
                            {saving && isRejected ? 'Salvando…' : 'Recuso'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-gray-500">Seu nome completo</label>
                <input
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                  value={signerName}
                  onChange={(e) => setSignerName(e.target.value)}
                  placeholder="Ex.: João Silva"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">Seu e-mail</label>
                <input
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                  value={signerEmail}
                  onChange={(e) => setSignerEmail(e.target.value)}
                  placeholder="Ex.: joao@email.com"
                />
              </div>
              <div>
                <label className="text-xs text-gray-500">CPF ou CNPJ de quem assina (para aprovar)</label>
                <input
                  className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                  value={signerDocument}
                  onChange={(e) => setSignerDocument(formatDocument(e.target.value))}
                  inputMode="numeric"
                  placeholder="000.000.000-00"
                />
              </div>
            </div>

            <label className="mt-3 flex items-start gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                className="mt-1"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
              />
              <span>{SIGNATURE_TERMS_SHORT}</span>
            </label>

            <div className="mt-3">
              <label className="text-xs text-gray-500">Comentário (opcional)</label>
              <textarea
                className="mt-1 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm min-h-[96px]"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Deixe um comentário..."
              />
            </div>

            {actionError && <div className="mt-3 text-sm text-red-600">{actionError}</div>}
            {actionSuccess && <div className="mt-3 text-sm text-green-700">{actionSuccess}</div>}
            <div className="mt-4 flex flex-col sm:flex-row gap-2">
              <button
                className="inline-flex items-center justify-center rounded-xl bg-green-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                onClick={handleApprove}
                disabled={actionLoading}
              >
                {actionLoading ? 'Enviando…' : 'Aprovar e assinar'}
              </button>
              <button
                className="inline-flex items-center justify-center rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
                onClick={handleReject}
                disabled={actionLoading}
              >
                {actionLoading ? 'Enviando…' : 'Rejeitar'}
              </button>
            </div>
          </div>
        )}

        <div className="text-xs text-gray-500">
          ID: ...{proposal.id.slice(-6)} • Atualizado em {fmtDateTime(proposal.updatedAt)}
        </div>
      </div>
    </div>
  );
}
