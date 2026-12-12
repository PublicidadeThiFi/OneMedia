import { CalendarClock, ListVideo, MonitorPlay, BarChart3 } from 'lucide-react';
import { usePublicPricingCatalog } from '../hooks/usePublicPricingCatalog';
import { DoohPackages } from './pricing/DoohPackages';

type Props = { onContract: () => void };

const STEPS = [
  { icon: MonitorPlay, title: 'Conecte a tela', text: 'Abra o Player OneMedia na TV, tablet ou painel e digite o código que aparece no painel.' },
  { icon: ListVideo, title: 'Envie suas mídias', text: 'Imagens e vídeos ficam na biblioteca e viram playlists prontas.' },
  { icon: CalendarClock, title: 'Programe os horários', text: 'Escolha o que passa em cada tela e em que horário, de uma tela ou de várias de uma vez.' },
  { icon: BarChart3, title: 'Acompanhe as exibições', text: 'Relatório de quantas vezes cada mídia passou em cada tela, para mostrar ao cliente.' },
];

/** Para quem ainda não tem DOOH: explica o módulo e leva para a contratação. */
export function DoohIntroPage({ onContract }: Props) {
  const { doohPlans } = usePublicPricingCatalog();
  return (
    <div className="p-4 md:p-8 space-y-6" style={{ maxWidth: 1100 }}>
      <div>
        <p className="text-sm font-semibold text-purple-700">DOOH</p>
        <h1 className="text-2xl font-bold text-gray-900">Telas digitais</h1>
        <p className="mt-1 text-sm text-gray-600">
          Gerencie TVs, painéis de LED e totens: envie mídias, monte a programação e veja o relatório de exibições.
          Você pode contratar só as telas, ou o Completo (mídia fixa + telas) com cerca de 15% de desconto.
        </p>
      </div>
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))' }}>
        {STEPS.map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-2xl border border-gray-200 bg-white p-4">
            <Icon className="h-5 w-5 text-purple-600" />
            <p className="mt-2 text-sm font-semibold text-gray-900">{title}</p>
            <p className="mt-1 text-xs text-gray-600">{text}</p>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-purple-100 bg-purple-50 p-4 md:p-6">
        <DoohPackages
          plans={doohPlans}
          billingPeriod="MONTHLY"
          subtitle="Cada pacote libera um número de telas. Dá para somar telas avulsas depois."
          actionLabel="Contratar"
          onAction={() => onContract()}
        />
      </div>
      <button
        type="button"
        onClick={onContract}
        className="rounded-xl bg-purple-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-purple-700"
      >
        Ver planos e contratar
      </button>
    </div>
  );
}
