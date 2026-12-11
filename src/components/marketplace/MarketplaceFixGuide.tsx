import { useEffect, useState } from 'react';
import { CheckCircle2, ListChecks, X } from 'lucide-react';
import { toast } from 'sonner';
import { useNavigation } from '../../contexts/NavigationContext';
import { fetchMarketplaceModerationProfiles } from '../../lib/marketplaceModerationApi';
import { MKT_FIX_EVENT, fixPath, readFixSession, writeFixSession, type FixSession } from '../../lib/marketplaceFixes';

/**
 * Painel no canto da tela: mostra a pendência atual do ponto, leva até ela,
 * valida e avança. No fim, volta para a Gestão Marketplace.
 */
export function MarketplaceFixGuide() {
  const navigate = useNavigation();
  const [session, setSession] = useState<FixSession | null>(() => readFixSession());
  const [checking, setChecking] = useState(false);

  useEffect(() => {
    const sync = () => setSession(readFixSession());
    window.addEventListener(MKT_FIX_EVENT, sync);
    return () => window.removeEventListener(MKT_FIX_EVENT, sync);
  }, []);

  if (!session) return null;
  const done = session.index >= session.steps.length;
  const step = done ? null : session.steps[session.index];

  const validate = async () => {
    if (!step) return;
    setChecking(true);
    try {
      const res = await fetchMarketplaceModerationProfiles({ q: session.pointName, pageSize: 50 });
      const item = res.items.find((i) => i.mediaPointId === session.pointId);
      const missing = item?.readiness.missing ?? [];
      if (missing.includes(step.label)) {
        toast.error(`Ainda falta: ${step.label}. ${step.hint}`);
        return;
      }
      // Pula também os próximos que já foram resolvidos.
      let next = session.index + 1;
      while (next < session.steps.length && !missing.includes(session.steps[next].label)) next += 1;
      const updated = { ...session, index: next };
      writeFixSession(updated);
      toast.success(
        next >= session.steps.length ? 'Tudo preenchido!' : `${step.label} ok. Pode seguir para o próximo.`,
      );
    } catch {
      toast.error('Não foi possível conferir agora. Tente de novo.');
    } finally {
      setChecking(false);
    }
  };

  const backToMarketplace = () => {
    const { pointId, pointName } = session;
    writeFixSession(null);
    navigate(`/app/marketplace-management?pointId=${encodeURIComponent(pointId)}&q=${encodeURIComponent(pointName)}`);
  };

  return (
    <div className="marketplace-fix-guide" role="dialog" aria-label="Pendências do Marketplace">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold text-gray-900">
          <ListChecks className="h-4 w-4" style={{ color: '#4f46e5' }} />
          Pendências de {session.pointName}
        </div>
        <button type="button" aria-label="Fechar guia" onClick={() => writeFixSession(null)} className="rounded p-1 hover:bg-gray-100">
          <X className="h-4 w-4" />
        </button>
      </div>
      <ol className="mt-2 space-y-1 text-sm">
        {session.steps.map((s, i) => (
          <li key={s.label} className="flex items-center gap-2" style={{ color: i < session.index ? '#047857' : i === session.index ? '#111827' : '#6b7280' }}>
            {i < session.index ? <CheckCircle2 className="h-4 w-4" /> : <span className="inline-block w-4 text-center">{i + 1}</span>}
            <span style={{ fontWeight: i === session.index ? 600 : 400 }}>{s.label}</span>
          </li>
        ))}
      </ol>
      {step ? (
        <>
          <p className="mt-2 text-xs text-gray-600">{step.hint}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="mfg-btn mfg-primary" onClick={() => navigate(fixPath(session, step))}>
              Ir para {step.label.toLowerCase()}
            </button>
            <button type="button" className="mfg-btn" disabled={checking} onClick={validate}>
              {checking ? 'Conferindo…' : 'Já preenchi, conferir'}
            </button>
          </div>
        </>
      ) : (
        <div className="mt-3">
          <p className="text-sm text-emerald-700">Tudo preenchido. Volte ao Marketplace para publicar.</p>
          <button type="button" className="mfg-btn mfg-primary mt-2" onClick={backToMarketplace}>
            Voltar ao Marketplace
          </button>
        </div>
      )}
    </div>
  );
}
