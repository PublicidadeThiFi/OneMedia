import { useState } from 'react';
import { CreditCard } from 'lucide-react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { cancelTrialCard, formatAmount, formatChargeDate, useTrialCard } from '../../lib/trialCard';

/** Cobrança agendada do teste grátis: data, valor e "Cancelar antes da cobrança". */
export function TrialCardCard() {
  const { info } = useTrialCard();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!info || info.status === 'NOT_REQUIRED') return null;

  const day = formatChargeDate(info.chargeDate);
  const cancel = async () => {
    setBusy(true);
    try {
      await cancelTrialCard();
      toast.success('Cobrança cancelada. Seu teste continua até o fim, sem custo.');
      setConfirming(false);
    } catch (error: any) {
      toast.error(error?.response?.data?.message || 'Não foi possível cancelar agora.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CreditCard className="w-5 h-5" />
          Cartão do teste grátis
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm text-gray-700">
        {info.status === 'BOUND' ? (
          <>
            <p>
              Cartão cadastrado. A 1ª cobrança{info.planName ? ` do plano ${info.planName}` : ''} de{' '}
              <b>{formatAmount(info.amount)}</b> será em <b>{day}</b>. Avisamos por e-mail 2 dias antes.
            </p>
            {confirming ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 space-y-2">
                <p className="text-red-800">
                  Ao cancelar, nada será cobrado. O teste continua até {day} e depois a conta fica só para consulta até
                  você assinar um plano.
                </p>
                <div className="flex gap-2">
                  <Button variant="destructive" disabled={busy} onClick={cancel}>
                    {busy ? 'Cancelando…' : 'Confirmar cancelamento'}
                  </Button>
                  <Button variant="outline" disabled={busy} onClick={() => setConfirming(false)}>
                    Manter
                  </Button>
                </div>
              </div>
            ) : (
              <Button variant="outline" onClick={() => setConfirming(true)}>
                Cancelar antes da cobrança
              </Button>
            )}
          </>
        ) : info.status === 'CANCELED' ? (
          <p>
            Cobrança cancelada. Nada será cobrado. Para continuar depois do teste, assine um plano abaixo.
          </p>
        ) : (
          <p>
            Para liberar o teste grátis, cadastre o cartão no aviso do topo da tela. Nada é cobrado agora: a 1ª cobrança só
            acontece em <b>{day || 'o fim do teste'}</b> e você pode cancelar antes sem custo.
          </p>
        )}
      </CardContent>
    </Card>
  );
}
