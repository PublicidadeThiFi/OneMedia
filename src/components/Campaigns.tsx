import { useEffect, useMemo, useState } from 'react';
import { Card, CardContent } from './ui/card';
import { Button } from './ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { Campaign, CampaignStatus } from '../types';
import { useCampaigns } from '../hooks/useCampaigns';
import { CampaignList } from './campaigns/CampaignList';
import { CampaignInstallationsView } from './campaigns/CampaignInstallationsView';
import { CampaignDetailsDrawer } from './campaigns/CampaignDetailsDrawer';
import { CampaignCheckInDialog } from './campaigns/CampaignCheckInDialog';
import CampaignReportDialog from './campaigns/CampaignReportDialog';
import { CampaignBillingDrawer } from './campaigns/CampaignBillingDrawer';
import { formatBRL, safeDate } from '../lib/format';
import { useTutorial } from '../contexts/TutorialContext';
import apiClient from '../lib/apiClient';
import { isAwaitingInstallation } from '../lib/campaignInstallation';
import { CheckingReportDialog } from './campaigns/CheckingReportDialog';

export function Campaigns() {
  const { activeTutorial, maybeOpenModuleTutorial, openModuleTutorial } = useTutorial();
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const { campaigns, total, loading, error, refetch, createCampaign, updateCampaign } = useCampaigns({
    search: searchQuery || undefined,
    status: statusFilter === 'all' ? undefined : (statusFilter as CampaignStatus | string),
  });

  // Dialogs e Drawers
  const [detailsDrawerCampaign, setDetailsDrawerCampaign] = useState<Campaign | null>(null);
  const [detailsDrawerTab, setDetailsDrawerTab] = useState<string>('summary');
  const [checkInDialogCampaign, setCheckInDialogCampaign] = useState<Campaign | null>(null);
  const [reportDialogCampaign, setReportDialogCampaign] = useState<Campaign | null>(null);
  const [billingDrawerCampaign, setBillingDrawerCampaign] = useState<Campaign | null>(null);

  // Estatísticas calculadas
  const stats = useMemo(() => {
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();

    const emVeiculacao = campaigns.filter((c) => c.status === CampaignStatus.EM_VEICULACAO);
    const emInstalacao = campaigns.filter((c) => isAwaitingInstallation(c.status));
    
    const finalizadasMes = campaigns.filter((c) => {
      if (c.status !== CampaignStatus.FINALIZADA) return false;
      const endDate = safeDate((c as any).endDate);
      if (!endDate) return false;
      return endDate.getMonth() === currentMonth && endDate.getFullYear() === currentYear;
    });

    const valorEmVeiculacao = emVeiculacao.reduce((sum, c) => {
      const cents = Number((c as any).totalAmountCents || 0);
      const valor = cents > 0 ? cents / 100 : 0;
      return sum + valor;
    }, 0);

    return {
      emVeiculacao: emVeiculacao.length,
      emInstalacao: emInstalacao.length,
      finalizadasMes: finalizadasMes.length,
      valorEmVeiculacao,
    };
  }, [campaigns]);

  // Campanhas por status
  const activeCampaigns = useMemo(
    () =>
      campaigns.filter(
        (c) =>
          c.status === CampaignStatus.RASCUNHO ||
          isAwaitingInstallation(c.status) ||
          c.status === CampaignStatus.EM_VEICULACAO ||
          c.status === CampaignStatus.ATIVA
      ),
    [campaigns]
  );

  const finishedCampaigns = useMemo(
    () => campaigns.filter((c) => c.status === CampaignStatus.FINALIZADA),
    [campaigns]
  );
  
  const cancelledCampaigns = useMemo(
    () => campaigns.filter((c) => c.status === CampaignStatus.CANCELADA),
    [campaigns]
  );



  useEffect(() => {
    if (activeTutorial) return;
    void maybeOpenModuleTutorial('campaigns-create-flow');
  }, [activeTutorial, maybeOpenModuleTutorial]);

  // Deep-link vindo de "O que fazer hoje": /app/campaigns?checkin=<id> abre o check-in.
  const [pendingCheckInId, setPendingCheckInId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('checkin');
  });
  useEffect(() => {
    if (!pendingCheckInId || loading) return;
    const params = new URLSearchParams(window.location.search);
    params.delete('checkin');
    const next = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${next ? `?${next}` : ''}`);
    const found = campaigns.find((c) => c.id === pendingCheckInId);
    setPendingCheckInId(null);
    if (found) {
      setCheckInDialogCampaign(found);
      return;
    }
    void apiClient
      .get<Campaign>(`/campaigns/${pendingCheckInId}`)
      .then((res) => {
        if (res.data?.id) setCheckInDialogCampaign(res.data);
      })
      .catch(() => undefined);
  }, [pendingCheckInId, loading, campaigns]);

  // Deep-link dos e-mails: /app/campaigns?campaignId=<id>[&tab=proofs] abre o detalhe.
  const [pendingDetailsId, setPendingDetailsId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('campaignId');
  });
  useEffect(() => {
    if (!pendingDetailsId || loading) return;
    const params = new URLSearchParams(window.location.search);
    const tab = params.get('tab') || 'summary';
    params.delete('campaignId');
    params.delete('tab');
    const next = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${next ? `?${next}` : ''}`);
    const found = campaigns.find((c) => c.id === pendingDetailsId);
    setPendingDetailsId(null);
    if (found) {
      setDetailsDrawerCampaign(found);
      setDetailsDrawerTab(tab);
      return;
    }
    void apiClient
      .get<Campaign>(`/campaigns/${pendingDetailsId}`)
      .then((res) => {
        if (res.data?.id) {
          setDetailsDrawerCampaign(res.data);
          setDetailsDrawerTab(tab);
        }
      })
      .catch(() => undefined);
  }, [pendingDetailsId, loading, campaigns]);

  // Assistente: "me manda o checking da campanha X" → /app/campaigns?checking=<id>.
  // Também relê ?campaignId= quando a navegação acontece com a tela já aberta.
  const [checkingCampaignId, setCheckingCampaignId] = useState<string | null>(null);
  useEffect(() => {
    const readDeepLink = () => {
      const params = new URLSearchParams(window.location.search);
      const checking = params.get('checking');
      const details = params.get('campaignId');
      if (details) setPendingDetailsId(details);
      if (!checking) return;
      params.delete('checking');
      const next = params.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${next ? `?${next}` : ''}`);
      setCheckingCampaignId(checking);
    };
    readDeepLink();
    window.addEventListener('onemedia:navigate', readDeepLink);
    return () => window.removeEventListener('onemedia:navigate', readDeepLink);
  }, []);

  // Handlers
  const handleViewDetails = (campaign: Campaign, tab: string = 'summary') => {
    setDetailsDrawerCampaign(campaign);
    setDetailsDrawerTab(tab);
  };

  const handleCheckIn = (campaign: Campaign) => {
    setCheckInDialogCampaign(campaign);
  };

  const handleGenerateReport = (campaign: Campaign) => {
    setReportDialogCampaign(campaign);
  };

  const handleViewBilling = (campaign: Campaign) => {
    setBillingDrawerCampaign(campaign);
  };

  return (
    <div className="p-8">
      {loading && <div>Carregando campanhas...</div>}
      {!loading && error && <div>Erro ao carregar campanhas.</div>}
      {/* Header */}
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4" data-tour="campaigns-overview">
        <div>
          <h1 className="text-gray-900 mb-2">Campanhas</h1>
          <p className="text-gray-600">
            Acompanhe suas campanhas, da instalação ao fim da veiculação
          </p>
        </div>
        <a
          href="/campo"
          target="_blank"
          rel="noreferrer"
          title="Ordens de serviço e fotos de instalação/comprovação no celular, funcionando sem sinal. Abra no celular e instale."
          className="inline-flex items-center rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-800 hover:bg-gray-50"
        >
          App de campo (celular)
        </a>
      </div>

      {/* Cards de Estatísticas */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-6">
        <Card className="cursor-pointer hover:shadow-lg transition-shadow">
          <CardContent className="pt-6">
            <p className="text-gray-600 text-sm mb-1">Em Veiculação</p>
            <p className="text-gray-900">{stats.emVeiculacao}</p>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:shadow-lg transition-shadow">
          <CardContent className="pt-6">
            <p className="text-gray-600 text-sm mb-1">Em Instalação</p>
            <p className="text-gray-900">{stats.emInstalacao}</p>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:shadow-lg transition-shadow">
          <CardContent className="pt-6">
            <p className="text-gray-600 text-sm mb-1">Finalizadas (Mês)</p>
            <p className="text-gray-900">{stats.finalizadasMes}</p>
          </CardContent>
        </Card>

        <Card className="cursor-pointer hover:shadow-lg transition-shadow">
          <CardContent className="pt-6">
            <p className="text-gray-600 text-sm mb-1">Valor em Veiculação</p>
            <p className="text-gray-900">
              {formatBRL(stats.valorEmVeiculacao)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="active" className="space-y-6">
        <TabsList data-tour="campaigns-filters">
          <TabsTrigger value="active">Em Andamento</TabsTrigger>
          <TabsTrigger value="finished">Finalizadas</TabsTrigger>
          <TabsTrigger value="cancelled">Canceladas</TabsTrigger>
          <TabsTrigger value="installations">Instalações OOH</TabsTrigger>
        </TabsList>

        {/* Tab: Em Andamento */}
        <TabsContent value="active" data-tour="campaigns-tracking">
          <div className="sr-only" data-tour="campaigns-create-destination">Lista de campanhas geradas</div>
          <CampaignList
            campaigns={activeCampaigns}
            showAllActions={true}
            onViewDetails={handleViewDetails}
            onCheckIn={handleCheckIn}
            onGenerateReport={handleGenerateReport}
            onViewBilling={handleViewBilling}
          />
        </TabsContent>

        {/* Tab: Finalizadas */}
        <TabsContent value="finished">
          <CampaignList
            campaigns={finishedCampaigns}
            showAllActions={false}
            onViewDetails={handleViewDetails}
            onGenerateReport={handleGenerateReport}
          />
        </TabsContent>

        {/* Tab: Canceladas */}
        <TabsContent value="cancelled">
          <CampaignList
            campaigns={cancelledCampaigns}
            showAllActions={false}
            onViewDetails={handleViewDetails}
            onGenerateReport={handleGenerateReport}
          />
        </TabsContent>

        {/* Tab: Instalações OOH */}
        <TabsContent value="installations">
          <CampaignInstallationsView
            campaigns={campaigns}
            onViewDetails={(campaign) => handleViewDetails(campaign, 'installations')}
            onCheckIn={handleCheckIn}
          />
        </TabsContent>
      </Tabs>

      {/* Info do Fluxo */}
      <div className="mt-6 p-4 bg-blue-50 rounded-lg">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-sm text-blue-900 mb-2" data-tour="campaigns-create">💡 Fluxo de Campanhas</p>
            <p className="text-sm text-blue-700" data-tour="campaigns-reports">
              A campanha é criada sozinha quando a proposta é aprovada. Ela passa por:{' '}
              <strong>Em instalação</strong> → <strong>Em veiculação</strong> (no ar) →{' '}
              <strong>Finalizada</strong> (ou <strong>Cancelada</strong>, por exemplo por falta de pagamento)
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => openModuleTutorial('campaigns-create-flow', { trackProgress: false })}
            className="border-blue-200 bg-white text-blue-700 hover:bg-blue-100"
          >
            Tutorial rápido
          </Button>
        </div>
      </div>

      {/* Dialogs e Drawers */}
      <CampaignDetailsDrawer
        open={!!detailsDrawerCampaign}
        onOpenChange={(open: boolean) => !open && setDetailsDrawerCampaign(null)}
        campaign={detailsDrawerCampaign}
        defaultTab={detailsDrawerTab}
        onRequestCheckIn={handleCheckIn}
      />

      <CampaignCheckInDialog
        open={!!checkInDialogCampaign}
        onOpenChange={(open: boolean) => !open && setCheckInDialogCampaign(null)}
        campaign={checkInDialogCampaign}
        onCheckInComplete={() => {
          // atualização suave: refetch da listagem e dos drawers
          refetch();
        }}
      />

      {checkingCampaignId && (
        <CheckingReportDialog
          campaignId={checkingCampaignId}
          open={!!checkingCampaignId}
          onOpenChange={(open: boolean) => !open && setCheckingCampaignId(null)}
        />
      )}

      <CampaignReportDialog
        open={!!reportDialogCampaign}
        onOpenChange={(open: boolean) => !open && setReportDialogCampaign(null)}
        campaign={reportDialogCampaign}
      />

      <CampaignBillingDrawer
        open={!!billingDrawerCampaign}
        onOpenChange={(open: boolean) => !open && setBillingDrawerCampaign(null)}
        campaign={billingDrawerCampaign}
      />
    </div>
  );
}
