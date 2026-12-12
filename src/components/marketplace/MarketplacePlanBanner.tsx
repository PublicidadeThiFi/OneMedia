import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, RefreshCw, Store } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '../../contexts/AuthContext';
import { useNavigation } from '../../contexts/NavigationContext';
import { UserRoleType } from '../../types';
import {
  fetchMarketplaceAllowance,
  setMarketplaceEnabled,
  type MarketplaceAllowance,
} from '../../lib/marketplaceAllowance';

function brDate(iso: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
}

function errorMessage(error: any, fallback: string) {
  const data = error?.response?.data;
  return (typeof data?.message === 'string' && data.message) || fallback;
}

/**
 * Marketplace por plano: mostra quantos pontos estão no ar e o limite do plano,
 * e deixa o Administrativo ligar/desligar (Pro para cima, ou com pacote avulso).
 */
export function MarketplacePlanBanner({
  refreshKey,
  onEnabledChange,
}: {
  refreshKey?: number;
  onEnabledChange?: (enabled: boolean) => void;
}) {
  const { user } = useAuth();
  const navigate = useNavigation();
  const isAdmin = Boolean(user?.isSuperAdmin || (user?.roles ?? []).includes(UserRoleType.ADMINISTRATIVO));
  const [data, setData] = useState<MarketplaceAllowance | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const next = await fetchMarketplaceAllowance();
      setData(next);
      onEnabledChange?.(next.enabled);
    } catch {
      setData(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const toggle = async (enabled: boolean) => {
    setBusy(true);
    try {
      const next = await setMarketplaceEnabled(enabled);
      setData(next);
      onEnabledChange?.(next.enabled);
      toast.success(enabled ? 'Marketplace ligado. Só os pontos publicados aparecem na vitrine.' : 'Marketplace desligado.');
    } catch (error) {
      toast.error(errorMessage(error, 'Não foi possível mudar o Marketplace agora.'));
    } finally {
      setBusy(false);
    }
  };

  if (!data) return null;
  const goSubscription = () => navigate('/app/settings?tab=subscription');
  const pct = data.limit ? Math.min(100, Math.round((data.published / data.limit) * 100)) : 0;

  if (!data.enabled) {
    return (
      <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 sm:flex-row">
        <AlertTriangle className="h-5 w-5 shrink-0" />
        <div className="min-w-0 flex-1">
          <strong>O Marketplace não está ligado para a sua empresa.</strong>
          {data.canEnable ? (
            <p className="mt-1">
              Seu plano inclui {data.limit === null ? 'pontos sem limite' : `${data.limit} pontos ativos`} no Marketplace.
              Prepare os perfis dos pontos e ligue quando quiser aparecer na vitrine.
            </p>
          ) : (
            <p className="mt-1">
              O Marketplace está incluso a partir do plano Pro (50 pontos ativos) e no Scale (200). No Start, você pode
              contratar pacotes de 25 pontos por R$ 49/mês.
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            {isAdmin && data.canEnable && (
              <button
                type="button"
                onClick={() => void toggle(true)}
                disabled={busy}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-60"
              >
                {busy ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Store className="h-4 w-4" />}
                Ligar Marketplace
              </button>
            )}
            {!data.canEnable && (
              <button
                type="button"
                onClick={goSubscription}
                className="rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-sm font-medium text-amber-900 hover:bg-amber-100"
              >
                Ver planos e pacotes
              </button>
            )}
            {!isAdmin && <span className="text-xs">Só o perfil Administrativo liga o Marketplace.</span>}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/60 p-4 text-sm text-indigo-950 sm:flex-row sm:items-center">
      <Store className="h-5 w-5 shrink-0 text-indigo-600" />
      <div className="min-w-0 flex-1">
        <div className="font-semibold">
          {data.limit === null
            ? `${data.published} ${data.published === 1 ? 'ponto' : 'pontos'} no ar no Marketplace (sem limite${data.legacy ? ` até ${brDate(data.legacyUntil)}` : ''})`
            : `${data.published} de ${data.limit} pontos no ar no Marketplace`}
        </div>
        {data.limit !== null && (
          <div className="mt-2 h-2 w-full max-w-md overflow-hidden rounded-full bg-white">
            <div
              className={`h-full rounded-full ${pct >= 100 ? 'bg-amber-500' : 'bg-indigo-500'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        )}
        {data.legacy && (
          <p className="mt-1 text-xs text-indigo-800">
            Sua empresa já usava o Marketplace: até {brDate(data.legacyUntil)} não há limite.{' '}
            {data.included === null
              ? 'Depois disso continua sem limite no seu plano.'
              : (data.included ?? 0) + data.extraPoints > 0
                ? `Depois vale o limite do seu plano: ${(data.included ?? 0) + data.extraPoints} pontos.`
                : 'Depois disso, o Marketplace precisa do plano Pro ou do pacote +25 pontos por R$ 49.'}{' '}
            Avisaremos 30, 15 e 7 dias antes.
          </p>
        )}
        {data.overBy > 0 && (
          <p className="mt-1 text-xs text-amber-800">
            Há {data.overBy} {data.overBy === 1 ? 'ponto' : 'pontos'} acima do limite: tire alguns do ar ou contrate mais pontos.
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {data.limit !== null && (
          <button
            type="button"
            onClick={goSubscription}
            className="rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
          >
            + 25 pontos (R$ 49/mês)
          </button>
        )}
        {isAdmin && (
          <button
            type="button"
            onClick={() => void toggle(false)}
            disabled={busy}
            className="rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-xs font-medium text-gray-600 hover:bg-gray-50 disabled:opacity-60"
          >
            Desligar
          </button>
        )}
      </div>
    </div>
  );
}
