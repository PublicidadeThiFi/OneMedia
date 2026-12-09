import { useEffect, useState } from 'react';
import { CheckCircle2, Loader2, Send, Trash2, XCircle } from 'lucide-react';
import { MarketplaceShell } from '../components/marketplace/MarketplaceShell';
import { useMarketplaceAuth } from '../contexts/MarketplaceAuthContext';
import { useNavigation } from '../contexts/NavigationContext';
import { createMarketplaceCustomerInquiry } from '../lib/marketplaceAccountApi';
import { getApiError } from '../lib/getApiError';
import {
  MarketplaceSelectionItem,
  SELECTION_EVENT,
  clearSelection,
  groupByPartner,
  readSelection,
  removeFromSelection,
} from '../lib/marketplaceSelection';

const TYPE_LABEL: Record<string, string> = { MONTHLY: 'Mensal', BIWEEKLY: 'Bisemanal', CUSTOM: 'Sob consulta' };
const br = (iso: string) => iso.split('-').reverse().join('/');

type Result = { ok: boolean; message?: string };

/**
 * Onda 6 (marketplace como porta única): pedido com vários pontos de uma vez.
 * Cada ponto vira uma solicitação para o exibidor dele, na mesma conta do anunciante.
 */
export default function MarketplaceSelectionPage() {
  const navigate = useNavigation();
  const { isAuthenticated } = useMarketplaceAuth();
  const [items, setItems] = useState<MarketplaceSelectionItem[]>(() => readSelection());
  const [notes, setNotes] = useState('');
  const [sending, setSending] = useState(false);
  const [results, setResults] = useState<Record<string, Result>>({});

  useEffect(() => {
    const update = () => setItems(readSelection());
    window.addEventListener(SELECTION_EVENT, update);
    return () => window.removeEventListener(SELECTION_EVENT, update);
  }, []);

  const send = async () => {
    if (!isAuthenticated) {
      navigate(`/marketplace/entrar?returnUrl=${encodeURIComponent('/marketplace/selecao')}`);
      return;
    }
    setSending(true);
    const next: Record<string, Result> = {};
    for (const it of items) {
      try {
        await createMarketplaceCustomerInquiry({
          slug: it.slug,
          startDate: it.startDate,
          endDate: it.endDate,
          campaignType: it.campaignType,
          notes: notes.trim() || undefined,
        });
        next[it.slug] = { ok: true };
        removeFromSelection(it.slug);
      } catch (error) {
        next[it.slug] = { ok: false, message: getApiError(error, 'Não foi possível enviar este ponto.').message };
      }
      setResults({ ...next });
    }
    setSending(false);
    const failed = Object.values(next).filter((r) => !r.ok).length;
    if (!failed) {
      clearSelection();
      navigate('/marketplace/solicitacoes?enviada=1');
    }
  };

  const groups = groupByPartner(items);
  const sentCount = Object.values(results).filter((r) => r.ok).length;

  return (
    <MarketplaceShell pageTitle="Sua seleção de pontos">
      <section className="marketplace-selection">
        <h1>Sua seleção de pontos</h1>
        <p className="marketplace-selection__intro">
          Peça vários pontos de uma vez. Cada exibidor recebe a solicitação dos pontos dele e responde pela plataforma.
          Você ainda não será cobrado.
        </p>

        {sentCount > 0 && (
          <p className="marketplace-selection__ok" role="status">
            <CheckCircle2 aria-hidden="true" /> {sentCount} {sentCount === 1 ? 'ponto enviado' : 'pontos enviados'}. Os que falharam continuam abaixo.
          </p>
        )}

        {items.length === 0 ? (
          <div className="marketplace-home-state">
            <h2>Nenhum ponto na seleção</h2>
            <p>Abra um ponto, escolha o período e toque em "Adicionar à seleção".</p>
            <button type="button" className="marketplace-button marketplace-button--primary" onClick={() => navigate('/buscar')}>
              Buscar pontos
            </button>
          </div>
        ) : (
          <>
            {groups.map((g) => (
              <div key={g.partnerName} className="marketplace-selection__group">
                <h2>{g.partnerName || 'Exibidor'}</h2>
                <ul>
                  {g.items.map((it) => {
                    const r = results[it.slug];
                    return (
                      <li key={it.slug}>
                        <a
                          href={`/pontos/${it.slug}`}
                          onClick={(e) => {
                            if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
                            e.preventDefault();
                            navigate(`/pontos/${it.slug}`);
                          }}
                        >
                          <strong>{it.name}</strong>
                        </a>
                        <span>{it.where}</span>
                        <span>
                          {TYPE_LABEL[it.campaignType]} · {br(it.startDate)} a {br(it.endDate)}
                        </span>
                        {r && !r.ok && (
                          <span className="marketplace-selection__error">
                            <XCircle aria-hidden="true" /> {r.message}
                          </span>
                        )}
                        <button type="button" aria-label={`Remover ${it.name}`} disabled={sending} onClick={() => removeFromSelection(it.slug)}>
                          <Trash2 aria-hidden="true" />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}

            <label className="marketplace-selection__notes">
              Observações para os exibidores (opcional)
              <textarea value={notes} maxLength={3000} rows={3} onChange={(e) => setNotes(e.target.value)} />
            </label>

            <div className="marketplace-selection__actions">
              <button type="button" className="marketplace-button marketplace-button--primary" disabled={sending} onClick={send}>
                {sending ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Send aria-hidden="true" />}
                {isAuthenticated
                  ? ` Enviar pedido (${items.length} ${items.length === 1 ? 'ponto' : 'pontos'})`
                  : ' Entrar para enviar o pedido'}
              </button>
              <button type="button" className="marketplace-button" disabled={sending} onClick={() => navigate('/buscar')}>
                Adicionar mais pontos
              </button>
            </div>
          </>
        )}
      </section>
    </MarketplaceShell>
  );
}
