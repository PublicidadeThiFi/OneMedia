import { useEffect, useState } from 'react';
import { useProductAccess } from '../contexts/ProductAccessContext';
import { DoohMarketplaceCampaignSelection } from './campaigns/DoohMarketplaceCampaignSelection';
import { DoohOverview } from './DoohOverview';
import { useAuth } from '../contexts/AuthContext';
import { DoohWorkspaceTabs } from './DoohWorkspaceTabs';
import { DoohPlayerInventoryReadOnly } from './DoohPlayerInventoryReadOnly';
import { DoohOperationalScreensPanel } from './DoohOperationalScreensPanel';
import { DoohReportsPanel } from './DoohReportsPanel';
import { DoohClockDisplay, DoohClockProvider } from './DoohClock';
import { DoohPlayerOperations } from './DoohPlayerOperations';
import { DoohPlayerPairingAndAssignment } from './DoohPlayerPairingAndAssignment';
import { DoohPlayerAuditReadOnly } from './DoohPlayerAuditReadOnly';
import { DoohGroupMembersSafeEditor } from './DoohGroupMembersSafeEditor';
import { DoohMediaLibraryReadOnly } from './DoohMediaLibraryReadOnly';
import { DoohPlaylistCatalogReadOnly } from './DoohPlaylistCatalogReadOnly';
import { DoohScheduleCatalogReadOnly } from './DoohScheduleCatalogReadOnly';
import { DOOH_SECTION_LABELS, type DoohFoundationSection } from '../lib/productNavigation';

type ScreensTask = 'my-screens' | 'technical';
type ProgrammingTask = 'screens' | 'advanced' | 'marketplace';
// F12: one place for screens. Connecting, renaming and disconnecting happen on each screen card.
const screenTasks = [
  { id: 'my-screens', label: 'Minhas telas' },
] as const;
// Support-only tools stay reachable for TI, out of everyone else's way.
const technicalTask = { id: 'technical', label: 'Suporte técnico', description: 'Aparelhos, grupos e histórico de comandos, para a equipe de TI.' } as const;
const programmingTasks = [
  { id: 'screens', label: 'Por tela', description: 'Escolha uma tela e defina o conteúdo e os horários em um só lugar.' },
  { id: 'marketplace', label: 'Campanhas do Marketplace', description: 'Vincule campanhas aprovadas conforme as regras da plataforma.' },
  { id: 'advanced', label: 'Várias telas de uma vez', description: 'Monte uma sequência uma vez e exiba nas telas que escolher.' },
] as const;
type AdvancedView = 'playlists' | 'schedules';
const explanations: Record<DoohFoundationSection, string> = {
  home: 'Veja o que precisa de você hoje.',
  screens: 'Veja como cada tela está e o que ela exibe.',
  library: 'Suas imagens e vídeos.',
  playlists: 'Listas de mídias prontas para usar em qualquer tela.',
  scheduling: 'O que cada tela exibe e quando.',
  reports: 'Quantas vezes cada mídia foi exibida em cada tela.',
};
function greeting(firstName: string) {
  const hour = Number(new Intl.DateTimeFormat('pt-BR', { hour: 'numeric', hour12: false, timeZone: 'America/Sao_Paulo' }).format(new Date()));
  const part = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  return firstName ? `${part}, ${firstName}` : part;
}

export function DoohFoundationPage({ section }: { section: DoohFoundationSection }) {
  const { snapshot } = useProductAccess();
  const { user } = useAuth();
  const isTechnical = (user?.roles ?? []).some(role => role === 'TI');
  const screenTabs = isTechnical ? [...screenTasks, technicalTask] : screenTasks;
  const urlView = () => typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('ux') : null;
  const [advancedView, setAdvancedView] = useState<AdvancedView>(() => urlView() === 'agendas' ? 'schedules' : 'playlists');
  const [screenTask, setScreenTask] = useState<ScreensTask>('my-screens');
  const [programmingTask, setProgrammingTask] = useState<ProgrammingTask>(() =>
    urlView() === 'agendas' || urlView() === 'listas' ? 'advanced' : 'screens');
  useEffect(() => {
    if (section === 'screens') setScreenTask('my-screens');
    if (section === 'scheduling') {const view=urlView();setProgrammingTask(view==='agendas'||view==='listas'?'advanced':'screens');if(view==='agendas')setAdvancedView('schedules');else if(view==='listas')setAdvancedView('playlists');}
  }, [section]);
  const mode = snapshot?.modules.DOOH.accessMode;
  const canReadClock = snapshot?.companyId === user?.companyId && (mode === 'FULL' || mode === 'READ_ONLY') &&
    (isTechnical || (user?.roles ?? []).includes('ADMINISTRATIVO'));
  return <DoohClockProvider enabled={canReadClock}><main className="dooh-ui mx-auto max-w-[1440px] space-y-5 p-4 pb-12 md:p-7">
    <header className="om-dooh-head">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-3xl">
          <h1 className="om-dooh-title">{section === 'home' ? greeting((user?.name ?? '').trim().split(/\s+/)[0] ?? '') : DOOH_SECTION_LABELS[section]}</h1>
          <p className="om-dooh-sub">{explanations[section]}</p>
        </div>
        <div className="space-y-2">{canReadClock && section === 'scheduling' && <DoohClockDisplay />}
        {mode !== 'FULL' && <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900" aria-label="Permissão do módulo">
          {mode === 'READ_ONLY' ? 'Acesso somente para consulta' : 'Acesso não concedido'}
        </p>}</div>
      </div>
    </header>
    {section === 'home' && <>
      <DoohOverview />
      <DoohOperationalScreensPanel attentionOnly />
    </>}
    {section === 'screens' && <>
      {/* F13: a single tab is just a repeated title; tabs only appear when TI also sees "Suporte técnico". */}
      {screenTabs.length > 1 && <DoohWorkspaceTabs tabs={screenTabs} selected={screenTask} onSelect={setScreenTask} label="Tarefas de telas e dispositivos" />}
      {screenTask === 'my-screens' && <>
        <DoohOperationalScreensPanel initialMediaId={new URLSearchParams(window.location.search).get('media') ?? undefined} />
        <details className="rounded-xl border border-gray-200 bg-white p-4"><summary className="cursor-pointer text-gray-700">Ligar uma tela a um ponto do Marketplace <span className="font-normal text-gray-500">(opcional)</span></summary><DoohPlayerPairingAndAssignment /></details>
      </>}
      {screenTask === 'technical' && isTechnical && <div className="space-y-4">
        <DoohPlayerInventoryReadOnly /><DoohPlayerOperations /><DoohPlayerAuditReadOnly /><DoohGroupMembersSafeEditor />
      </div>}
    </>}
    {section === 'library' && <DoohMediaLibraryReadOnly />}
    {section === 'playlists' && <DoohPlaylistCatalogReadOnly standalone />}
    {section === 'scheduling' && <>
      <DoohWorkspaceTabs tabs={programmingTasks} selected={programmingTask} onSelect={setProgrammingTask} label="Áreas de programação" />
      {programmingTask === 'screens' && <DoohOperationalScreensPanel contentOnly />}
      {programmingTask === 'advanced' && <div className="space-y-4">
        <p className="rounded-xl bg-gray-50 p-3 text-sm text-gray-700">Use quando várias TVs exibem o mesmo conteúdo, como uma rede de lojas. Para uma TV só, “Por tela” é mais rápido.</p>
        <DoohWorkspaceTabs tabs={[
          { id: 'playlists', label: '1. Sequências', description: 'Escolha as mídias, defina a ordem e publique a sequência.' },
          { id: 'schedules', label: '2. Horários e telas', description: 'Escolha a sequência publicada, os horários e as telas que vão exibir.' },
        ]} selected={advancedView} onSelect={setAdvancedView} label="Várias telas de uma vez" />
        {advancedView === 'playlists' ? <DoohPlaylistCatalogReadOnly /> : <DoohScheduleCatalogReadOnly />}
      </div>}
      {programmingTask === 'marketplace' && <DoohMarketplaceCampaignSelection />}
    </>}
    {section === 'reports' && <DoohReportsPanel />}
  </main></DoohClockProvider>;
}
