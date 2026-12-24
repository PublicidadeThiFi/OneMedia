import { Component, type ReactNode, useEffect, useMemo, useState } from 'react';
import { useTutorialDemo } from '../tutorials/useTutorialDemo';
import { Banknote, CheckCircle, Edit, FileText, Plus, Send } from 'lucide-react';
import { PageHeader } from './om/PageHeader';
import { StatCard, StatGrid } from './om/StatCard';
import { EmptyState, ListSkeleton } from './om/EmptyState';
import { toast } from 'sonner';
import { Card, CardContent } from './ui/card';
import { Button } from './ui/button';
import { Proposal, ProposalStatus } from '../types';
import { useProposals } from '../hooks/useProposals';
import { ProposalAdvancedFiltersSheet, AdvancedFilters } from './proposals/ProposalAdvancedFiltersSheet';
import { ProposalDetailsDrawer } from './proposals/ProposalDetailsDrawer';
import { ProposalFiltersBar } from './proposals/ProposalFiltersBar';
import { ProposalFormWizard } from './proposals/ProposalFormWizard';
import { ProposalsTable } from './proposals/ProposalsTable';
import { PiImportDialog } from './proposals/PiImportDialog';
import { errorToText, openReportProblem } from '../lib/reportProblem';
import type { Page } from '../types/app-page';

interface ProposalsProps {
  onNavigate: (page: Page) => void;
}

const MEDIA_MAP_SELECTION_STORAGE_KEY = 'ONE_MEDIA_MEDIAMAP_PRESELECT_POINT_IDS';

class ProposalDetailsErrorBoundary extends Component<
  { children: ReactNode; onBack: () => void },
  { hasError: boolean; error?: unknown }
> {
  state: { hasError: boolean; error?: unknown } = { hasError: false };

  static getDerivedStateFromError(error: unknown) {
    return { hasError: true, error };
  }

  componentDidCatch(error: unknown) {
    // Avoid a completely blank screen in production.
    console.error('Erro ao renderizar detalhes da proposta:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-6 border border-red-200 rounded-lg bg-red-50">
          <p className="text-red-700 font-medium mb-2">Não foi possível abrir os detalhes da proposta.</p>
          <p className="text-sm text-red-700 mb-4">
            Volte e tente novamente. Se continuar, relate o problema para a nossa equipe.
          </p>
          <Button type="button" variant="outline" onClick={this.props.onBack}>
            Voltar
          </Button>
          <Button type="button" variant="outline" className="ml-2" onClick={() => openReportProblem(errorToText(this.state.error))}>
            Relatar problema
          </Button>
        </div>
      );
    }

    return this.props.children;
  }
}

export function Proposals({ onNavigate }: ProposalsProps) {
  const proposalsTutorialDemo = useTutorialDemo('proposals');
  // Filtros básicos
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const pageSize = 40;

  // Filtros avançados
  const [advancedFilters, setAdvancedFilters] = useState<AdvancedFilters>({
    proposalStatuses: [],
    campaignStatus: undefined,
    billingStatus: undefined,
    responsibleUserId: undefined,
    createdFrom: undefined,
    createdTo: undefined,
  });
  const [isAdvancedFiltersOpen, setIsAdvancedFiltersOpen] = useState(false);

  const effectiveStatus = useMemo(() => {
    if (statusFilter !== 'all') return statusFilter as ProposalStatus;
    if (advancedFilters.proposalStatuses.length) return advancedFilters.proposalStatuses;
    return undefined;
  }, [statusFilter, advancedFilters.proposalStatuses]);

  const {
    proposals,
    total,
    totalPages,
    stats: apiStats,
    loading,
    error,
    refetch,
    createProposal,
    updateProposal,
    updateProposalStatus,
    getProposalById,
    duplicateProposal,
  } = useProposals({
    search: searchQuery || undefined,
    status: effectiveStatus,
    responsibleUserId: advancedFilters.responsibleUserId,
    createdFrom: advancedFilters.createdFrom,
    createdTo: advancedFilters.createdTo,
    orderBy: 'createdAt',
    sortOrder: 'desc',
    page,
    pageSize,
  });

  // Sempre que filtros mudarem, volta para a primeira página.
  useEffect(() => {
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    searchQuery,
    statusFilter,
    advancedFilters.responsibleUserId,
    advancedFilters.createdFrom,
    advancedFilters.createdTo,
    advancedFilters.proposalStatuses.join('|'),
  ]);

  // Dialogs e Drawers
  const [isFormWizardOpen, setIsFormWizardOpen] = useState(false);
  const [editingProposal, setEditingProposal] = useState<Proposal | null>(null);
  const [initialMediaPointId, setInitialMediaPointId] = useState<string | null>(null);
  const [initialMediaPointIds, setInitialMediaPointIds] = useState<string[] | null>(null);
  const [detailsDrawerProposal, setDetailsDrawerProposal] = useState<Proposal | null>(null);
  const [loadingSingle, setLoadingSingle] = useState(false);
  const [isPiImportOpen, setIsPiImportOpen] = useState(false);
  const [piImportId, setPiImportId] = useState<string | null>(null);

  // Aviso de "PI recebido por e-mail": /app/proposals?piImportId=...
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const id = params.get('piImportId');
    if (!id) return;
    params.delete('piImportId');
    const next = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${next ? `?${next}` : ''}`);
    setPiImportId(id);
    setIsPiImportOpen(true);
  }, []);

  // Aviso "Ofereça renovação": /app/proposals?renewFrom=<proposalId> cria a cópia em rascunho e abre.
  useEffect(() => {
    const readRenew = () => {
      const params = new URLSearchParams(window.location.search);
      const id = params.get('renewFrom');
      if (!id) return;
      params.delete('renewFrom');
      const next = params.toString();
      window.history.replaceState({}, '', `${window.location.pathname}${next ? `?${next}` : ''}`);
      void handleDuplicateProposal({ id } as Proposal);
    };
    readRenew();
    window.addEventListener('onemedia:navigate', readRenew);
    return () => window.removeEventListener('onemedia:navigate', readRenew);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Deep-link: /app/proposals?new=1&mediaPointId=... ou seleção do Mídia Map (Etapa 4)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const shouldOpenNew = params.get('new');
    const mp = params.get('mediaPointId');
    const mpIdsParam = params.get('mediaPointIds');

    let ids: string[] = [];

    if (mpIdsParam) {
      ids = mpIdsParam
        .split(',')
        .map((s) => String(s || '').trim())
        .filter(Boolean);
    }

    if (!ids.length) {
      try {
        const raw = sessionStorage.getItem(MEDIA_MAP_SELECTION_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            ids = parsed.map((x) => String(x || '').trim()).filter(Boolean);
          }
        }
      } catch {
        // ignore
      }
    }

    if (!ids.length && mp) {
      ids = [mp];
    }

    if (ids.length) {
      setInitialMediaPointIds(ids);
      setInitialMediaPointId(ids[0]);
    } else {
      setInitialMediaPointIds(null);
      setInitialMediaPointId(null);
    }

    if (shouldOpenNew === '1' || shouldOpenNew === 'true' || ids.length) {
      setEditingProposal(null);
      setIsFormWizardOpen(true);
    }

    // limpa query params para não reabrir ao voltar/fechar
    if (shouldOpenNew || mp || mpIdsParam) {
      if (shouldOpenNew) params.delete('new');
      if (mp) params.delete('mediaPointId');
      if (mpIdsParam) params.delete('mediaPointIds');
      const next = params.toString();
      const url = `${window.location.pathname}${next ? `?${next}` : ''}`;
      window.history.replaceState({}, '', url);
    }

    // evita reabrir caso o usuário volte
    try {
      sessionStorage.removeItem(MEDIA_MAP_SELECTION_STORAGE_KEY);
    } catch {
      // ignore
    }
  }, []);

  // Deep-link vindo de "O que fazer hoje": /app/proposals?proposalId=...
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const proposalId = params.get('proposalId');
    if (!proposalId) return;
    params.delete('proposalId');
    const next = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${next ? `?${next}` : ''}`);
    let cancelled = false;
    void (async () => {
      try {
        const full = await getProposalById(proposalId);
        if (!cancelled && full) setDetailsDrawerProposal(full);
      } catch {
        if (!cancelled) toast.error('Não foi possível abrir a proposta.');
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cards de estatísticas (baseado na lista carregada)
  const fallbackStats = useMemo(() => {
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();

    const approved = proposals.filter((p) => p.status === ProposalStatus.APROVADA);
    const totalNonDraft = proposals.filter((p) => p.status !== ProposalStatus.RASCUNHO);
    const approvalRate =
      totalNonDraft.length > 0
        ? Math.round((approved.length / totalNonDraft.length) * 100)
        : 0;

    const approvedThisMonth = approved.filter((p) => {
      if (!p.approvedAt) return false;
      const date = new Date(p.approvedAt as any);
      return date.getMonth() === currentMonth && date.getFullYear() === currentYear;
    });

    const totalApprovedAmount = approvedThisMonth.reduce(
      (sum, p) => sum + Number((p as any).totalAmount ?? 0) ,
      0
    );

    const sent = proposals.filter((p) => p.status === ProposalStatus.ENVIADA);
    const drafts = proposals.filter((p) => p.status === ProposalStatus.RASCUNHO);

    return {
      approved: approved.length,
      approvalRate,
      totalApprovedAmount,
      sent: sent.length,
      drafts: drafts.length,
    };
  }, [proposals]);

  const stats = useMemo(() => {
    return (
      apiStats ?? {
        approved: fallbackStats.approved,
        approvalRate: fallbackStats.approvalRate,
        totalApprovedAmount: fallbackStats.totalApprovedAmount,
        sent: fallbackStats.sent,
        drafts: fallbackStats.drafts,
      }
    );
  }, [apiStats, fallbackStats]);

  const handleNewProposal = () => {
    setEditingProposal(null);
    setInitialMediaPointId(null);
    setInitialMediaPointIds(null);
    setIsFormWizardOpen(true);
  };

  const handleEditProposal = async (proposal: Proposal) => {
    try {
      setLoadingSingle(true);
      const full = await getProposalById(proposal.id);
      setEditingProposal(full);
      setIsFormWizardOpen(true);
    } catch {
      toast.error('Erro ao carregar proposta para edição');
    } finally {
      setLoadingSingle(false);
    }
  };

const handleViewDetails = async (proposal: Proposal) => {
  // Immediately show the lightweight proposal we already have to avoid
  // blocking the UI and triggering auth refresh flows.
  setDetailsDrawerProposal(proposal);

  // Fetch full proposal in background and patch details when available.
  try {
    setLoadingSingle(true);
    const full = await getProposalById(proposal.id);
    // eslint-disable-next-line no-console
    console.debug('Loaded full proposal for details:', full);
    setDetailsDrawerProposal((prev) => (prev && prev.id === full.id ? full : prev));
  } catch (err) {
    // Non-fatal: keep showing the lightweight proposal and log the issue.
    // eslint-disable-next-line no-console
    console.warn('Erro ao carregar detalhes completos da proposta:', err);
  } finally {
    setLoadingSingle(false);
  }
};

  // Cria uma cópia em rascunho (itens incluídos) e abre para revisar datas e validade.
  const handleDuplicateProposal = async (proposal: Proposal) => {
    try {
      setLoadingSingle(true);
      const copy = await duplicateProposal(proposal.id);
      const copyId = copy?.id;
      await refetch();
      if (!copyId) {
        toast.success('Proposta duplicada.');
        return;
      }
      const full = await getProposalById(copyId);
      setEditingProposal(full);
      setIsFormWizardOpen(true);
      toast.success('Cópia criada como rascunho. Revise o período e a validade antes de enviar.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao duplicar proposta');
    } finally {
      setLoadingSingle(false);
    }
  };

  const handleSendProposal = async (proposal: Proposal) => {
    try {
      await updateProposalStatus(proposal.id, ProposalStatus.ENVIADA);
      toast.success('Proposta enviada.');
      refetch();
    } catch {
      toast.error('Erro ao enviar proposta');
    }
  };

  const handleSaveProposal = async (proposalData: Partial<Proposal>): Promise<boolean> => {
    try {
      const desiredStatus = proposalData.status;

      // Mantém o update (PUT) somente para campos/itens. Status sempre via PATCH /status.
      const { status, ...payload } = proposalData;

      let saved: Proposal;

      if (editingProposal?.id) {
        saved = await updateProposal(editingProposal.id, payload);
        toast.success('Proposta atualizada com sucesso!');
      } else {
        saved = await createProposal(payload);
        toast.success('Proposta criada com sucesso!');
      }

      if (desiredStatus && desiredStatus !== saved.status) {
        await updateProposalStatus(saved.id, desiredStatus);
      }

      setIsFormWizardOpen(false);
      setEditingProposal(null);
      await refetch();

      return true;
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Erro ao salvar proposta';
      toast.error(msg);
      return false;
    }
  };

  const handleApplyAdvancedFilters = (filters: AdvancedFilters) => {
    setAdvancedFilters(filters);
  };

  return (
    <div className="p-4 md:p-8">
      <PageHeader
        title="Propostas"
        description="Monte, envie e acompanhe suas propostas comerciais"
        dataTour="proposals-overview"
        actions={
          <>
            <Button type="button" variant="outline" className="gap-2" onClick={() => setIsPiImportOpen(true)}>
              <FileText className="w-4 h-4" />
              Importar PI
            </Button>
            <Button type="button" className="gap-2" onClick={handleNewProposal} disabled={loadingSingle} data-tour="proposals-create">
              <Plus className="w-4 h-4" />
              Nova proposta
            </Button>
          </>
        }
      />

      <PiImportDialog
        open={isPiImportOpen}
        piImportId={piImportId}
        onOpenChange={(value) => {
          setIsPiImportOpen(value);
          if (!value) setPiImportId(null);
        }}
        onCreated={(proposalId) => {
          void refetch();
          void (async () => {
            try {
              const full = await getProposalById(proposalId);
              if (full) setDetailsDrawerProposal(full);
            } catch {
              // a lista já mostra a proposta nova
            }
          })();
        }}
      />

      {!loading && error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Não foi possível carregar as propostas. Tente atualizar a página.
        </div>
      )}

      <StatGrid>
        <StatCard
          icon={CheckCircle}
          tone="green"
          label="Aprovadas"
          value={stats.approved}
          hint={`Taxa de aprovação: ${stats.approvalRate}%`}
          hintTone="good"
          onClick={() => setStatusFilter(ProposalStatus.APROVADA)}
          active={statusFilter === ProposalStatus.APROVADA}
        />
        <StatCard
          icon={Banknote}
          tone="blue"
          label="Valor aprovado"
          value={`R$ ${stats.totalApprovedAmount.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
          hint="No mês"
        />
        <StatCard
          icon={Send}
          tone="violet"
          label="Enviadas"
          value={stats.sent}
          hint="Aguardando retorno"
          onClick={() => setStatusFilter(ProposalStatus.ENVIADA)}
          active={statusFilter === ProposalStatus.ENVIADA}
        />
        <StatCard
          icon={Edit}
          tone="gray"
          label="Rascunhos"
          value={stats.drafts}
          hint="Em elaboração"
          onClick={() => setStatusFilter(ProposalStatus.RASCUNHO)}
          active={statusFilter === ProposalStatus.RASCUNHO}
        />
      </StatGrid>

      <div className="om-card-table">
        <ProposalFiltersBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          statusFilter={statusFilter}
          onStatusChange={(value: string) => setStatusFilter(value)}
          onOpenAdvancedFilters={() => setIsAdvancedFiltersOpen(true)}
        />

        {loading && proposals.length === 0 ? (
          <ListSkeleton rows={5} />
        ) : !loading && proposals.length === 0 && !proposalsTutorialDemo ? (
          <EmptyState
            icon={FileText}
            title={searchQuery || statusFilter !== 'all' || advancedFilters.proposalStatuses.length > 0 ? 'Nenhuma proposta encontrada' : 'Nenhuma proposta ainda'}
            description={
              searchQuery || statusFilter !== 'all' || advancedFilters.proposalStatuses.length > 0
                ? 'Tente outro termo de busca ou limpe os filtros.'
                : 'Monte a primeira proposta com os pontos do seu inventário e envie ao cliente por link ou PDF.'
            }
            action={
              <Button type="button" className="gap-2" onClick={handleNewProposal} disabled={loadingSingle}>
                <Plus className="w-4 h-4" />
                Nova proposta
              </Button>
            }
          />
        ) : (
          <ProposalsTable
            proposals={proposals}
            onViewDetails={handleViewDetails}
            onEditProposal={handleEditProposal}
            onSendProposal={handleSendProposal}
            onDuplicateProposal={handleDuplicateProposal}
            demo={proposalsTutorialDemo}
          />
        )}

        <div className="om-pager">
          <span>
            {total > 0 ? `${total} ${total === 1 ? 'proposta' : 'propostas'} · ` : ''}Página {page} de {totalPages || 1}
          </span>
          <div>
            <Button type="button"
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={loading || page <= 1}
            >
              Anterior
            </Button>
            <Button type="button"
              variant="outline"
              size="sm"
              onClick={() => setPage((p) => Math.min(totalPages || 1, p + 1))}
              disabled={loading || page >= (totalPages || 1)}
            >
              Próxima
            </Button>
          </div>
        </div>
      </div>

      {/* Dialogs */}
      <ProposalAdvancedFiltersSheet
        open={isAdvancedFiltersOpen}
        onOpenChange={setIsAdvancedFiltersOpen}
        filters={advancedFilters}
        onApplyFilters={handleApplyAdvancedFilters}
      />

      <ProposalFormWizard
        open={isFormWizardOpen}
        onOpenChange={(open) => {
          setIsFormWizardOpen(open);
          if (!open) {
            setEditingProposal(null);
            setInitialMediaPointId(null);
            setInitialMediaPointIds(null);
          }
        }}
        proposal={editingProposal}
        initialMediaPointId={initialMediaPointId}
        initialMediaPointIds={initialMediaPointIds}
        onSave={handleSaveProposal}
        onNavigate={onNavigate}
      />

      {/* Detalhes da Proposta (view em Dialog grande, sem navegação/"página em branco") */}
      <ProposalDetailsErrorBoundary onBack={() => setDetailsDrawerProposal(null)}>
        <ProposalDetailsDrawer
          open={!!detailsDrawerProposal}
          onOpenChange={(open) => {
            if (!open) setDetailsDrawerProposal(null);
          }}
          proposal={detailsDrawerProposal}
          onNavigate={onNavigate}
        />
      </ProposalDetailsErrorBoundary>
    </div>
  );
}
