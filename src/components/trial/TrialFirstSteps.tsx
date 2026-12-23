import { useEffect, useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import apiClient from '../../lib/apiClient';
import { useNavigation } from '../../contexts/NavigationContext';
import { closeTrialNotice, isTrialNoticeClosed } from '../../lib/trialNotices';
import './trial-first-steps.css';

type StepKey = 'points' | 'proposal' | 'mediaKit' | 'screen' | 'media' | 'schedule';
type FirstSteps = { active: boolean; doohOnly: boolean; steps: Array<{ key: StepKey; done: boolean }> };

const STEPS: Record<StepKey, { label: string; path: string }> = {
  points: { label: 'Cadastrar pontos', path: '/app/inventory' },
  proposal: { label: 'Criar proposta', path: '/app/proposals' },
  mediaKit: { label: 'Enviar o Mídia Kit', path: '/app/mediakit' },
  screen: { label: 'Cadastrar uma tela', path: '/app/dooh/screens' },
  media: { label: 'Enviar uma mídia', path: '/app/dooh/library' },
  schedule: { label: 'Publicar a programação', path: '/app/dooh/scheduling' },
};

/** "Comece por aqui": aparece na tela inicial durante o teste grátis, até tudo ficar pronto ou a pessoa fechar. */
export function TrialFirstSteps({ companyId }: { companyId?: string }) {
  const navigate = useNavigation();
  const [data, setData] = useState<FirstSteps | null>(null);
  const [closed, setClosed] = useState(() => isTrialNoticeClosed('first-steps', companyId));

  useEffect(() => {
    if (closed) return;
    let cancelled = false;
    apiClient
      .get<FirstSteps>('/trial/first-steps')
      .then((res) => {
        if (!cancelled) setData(res.data);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [closed]);

  if (closed || !data?.active || !data.steps?.length || data.steps.every((step) => step.done)) return null;

  return (
    <section className="tfs" aria-label="Comece por aqui">
      <div className="tfs-h">
        <div>
          <h2>Comece por aqui</h2>
          <p>
            {data.doohOnly
              ? 'Cadastre sua tela, envie uma mídia e publique a programação.'
              : 'Cadastre seus pontos, crie uma proposta e envie seu Mídia Kit.'}{' '}
            Cada item é marcado sozinho quando você termina.
          </p>
        </div>
        <button
          type="button"
          className="tfs-x"
          aria-label="Fechar"
          onClick={() => {
            closeTrialNotice('first-steps', companyId);
            setClosed(true);
          }}
        >
          <X />
        </button>
      </div>
      <ol className="tfs-l">
        {data.steps.map(({ key, done }, index) => (
          <li key={key}>
            <button type="button" className={done ? 'tfs-s tfs-done' : 'tfs-s'} onClick={() => navigate(STEPS[key].path)}>
              <span className="tfs-n">{done ? <Check aria-hidden="true" /> : index + 1}</span>
              <span className="tfs-t">
                {STEPS[key].label}
                {done ? <small>Pronto</small> : null}
              </span>
              {done ? null : <ArrowRight className="tfs-a" aria-hidden="true" />}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}
