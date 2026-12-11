import { useEffect, useState } from 'react';
import { CreditCard } from 'lucide-react';
import { toast } from 'sonner';
import { useCompany } from '../../contexts/CompanyContext';
import {
  confirmTrialCard,
  formatAmount,
  formatChargeDate,
  startTrialCard,
  useTrialCard,
} from '../../lib/trialCard';

/**
 * Teste grátis com cartão obrigatório: enquanto o cartão não é cadastrado a
 * conta fica só para consulta. A 1ª cobrança só acontece no fim do teste.
 */
export function TrialCardBanner() {
  const { info, refresh } = useTrialCard();
  const { company, refreshCompanyData } = useCompany();
  const [document, setDocument] = useState('');
  const [busy, setBusy] = useState(false);

  // Volta do Asaas (?card=ok|cancel|expired): liga a assinatura criada.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const flag = params.get('card');
    if (!flag) return;
    params.delete('card');
    const qs = params.toString();
    window.history.replaceState(null, '', `${window.location.pathname}${qs ? `?${qs}` : ''}`);
    if (flag !== 'ok') {
      toast.message('O cartão não foi cadastrado. Você pode tentar de novo quando quiser.');
      void refresh();
      return;
    }
    let tries = 0;
    const tick = async () => {
      tries += 1;
      try {
        const next = await confirmTrialCard();
        if (next.status === 'BOUND') {
          toast.success(`Cartão cadastrado. A 1ª cobrança será em ${formatChargeDate(next.chargeDate)}.`);
          void refreshCompanyData();
          return;
        }
      } catch {
        // tenta de novo
      }
      if (tries < 6) window.setTimeout(tick, 5000);
      else toast.message('Estamos confirmando o cartão com o Asaas. Isso pode levar alguns minutos.');
    };
    void tick();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!info || (info.status !== 'REQUIRED' && info.status !== 'PENDING')) return null;

  const needsDocument = !String((company as any)?.cnpj || '').replace(/\D/g, '');
  const chargeDay = formatChargeDate(info.chargeDate);

  const start = async () => {
    const digits = document.replace(/\D/g, '');
    if (needsDocument && digits.length !== 11 && digits.length !== 14) {
      toast.error('Informe o CNPJ ou CPF de quem vai pagar.');
      return;
    }
    setBusy(true);
    try {
      const out = await startTrialCard(needsDocument ? digits : undefined);
      window.location.assign(out.checkoutUrl);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Não foi possível abrir o cadastro do cartão.');
      setBusy(false);
    }
  };

  return (
    <div className="px-4 md:px-8 py-4 border-b trial-card-banner">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div className="flex gap-3 items-start">
          <CreditCard className="w-6 h-6 shrink-0" style={{ color: '#4f46e5' }} />
          <div className="text-sm text-gray-800 space-y-1">
            <p className="font-semibold">Cadastre o cartão para liberar o teste grátis</p>
            <p>
              Nada é cobrado agora. A 1ª cobrança{info.planName ? ` do plano ${info.planName}` : ''}
              {info.amount ? ` (${formatAmount(info.amount)})` : ''} só acontece em{' '}
              <b>{chargeDay || 'o fim do teste'}</b>. Você pode cancelar antes dessa data, sem custo, em
              Configurações › Assinatura, e vamos avisar por e-mail 2 dias antes.
            </p>
            {info.status === 'PENDING' ? (
              <p className="text-gray-600">Já começou? Se o cartão foi aceito, a conta libera em alguns minutos.</p>
            ) : null}
          </div>
        </div>
        <div className="flex flex-col sm:flex-row gap-2 sm:items-center">
          {needsDocument ? (
            <input
              value={document}
              onChange={(e) => setDocument(e.target.value)}
              placeholder="CNPJ ou CPF"
              inputMode="numeric"
              className="px-3 py-2 border rounded-lg text-sm"
              style={{ minWidth: 170 }}
            />
          ) : null}
          <button
            type="button"
            disabled={busy}
            onClick={start}
            className="px-4 py-2 rounded-lg text-sm font-medium text-white disabled:opacity-60"
            style={{ background: '#4f46e5' }}
          >
            {busy ? 'Abrindo…' : info.status === 'PENDING' ? 'Continuar cadastro do cartão' : 'Cadastrar cartão'}
          </button>
        </div>
      </div>
    </div>
  );
}
