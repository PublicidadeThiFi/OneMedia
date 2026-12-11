import { useTutorial } from '../contexts/TutorialContext';

/**
 * true enquanto o tutorial da página (ou de um fluxo dela) está aberto.
 * Use para mostrar um exemplo fictício quando a lista está vazia, só durante o tutorial,
 * para os passos terem onde apontar. Nada é salvo.
 */
export function useTutorialDemo(...moduleKeys: string[]): boolean {
  const { isOpen, activeTutorial } = useTutorial();
  if (!isOpen || !activeTutorial) return false;
  const key = String((activeTutorial as { moduleKey?: string }).moduleKey ?? '');
  return moduleKeys.includes(key);
}

/** Selo para deixar claro que o item é só um exemplo do tutorial. */
export const TUTORIAL_DEMO_LABEL = 'Exemplo do tutorial';
