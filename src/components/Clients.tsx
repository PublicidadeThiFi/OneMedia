import { useEffect, useState } from 'react';
import { Mail, Plus, Sparkles, Target, UserCheck, Users } from 'lucide-react';
import { PageHeader } from './om/PageHeader';
import { StatCard, StatGrid } from './om/StatCard';
import { ListSkeleton } from './om/EmptyState';
import { Button } from './ui/button';
import { Card, CardContent } from './ui/card';
import { Client, ClientStatus } from '../types';
import { useClients } from '../hooks/useClients';
import apiClient from '../lib/apiClient';
import { ClientFormDialog } from './clients/ClientFormDialog';
import { ClientDetailsDrawer } from './clients/ClientDetailsDrawer';
import { ClientsTable } from './clients/ClientsTable';
import { MarketingEmailsDialog } from './clients/MarketingEmailsDialog';
import { ClientFiltersBar } from './clients/ClientFiltersBar';
import { toast } from 'sonner';

export function Clients() {
  // Filtros e paginação
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [ownerFilter, setOwnerFilter] = useState<string>('all');
  const [page, setPage] = useState(1);
  const pageSize = 40;
  const [marketingOpen, setMarketingOpen] = useState(false);

  // Sempre que filtros mudarem, volta para a página 1
  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter, ownerFilter]);

  const { clients, total, loading, error, refetch } = useClients({
    search: searchQuery || undefined,
    status: statusFilter === 'all' ? undefined : (statusFilter as ClientStatus | string),
    ownerUserId: ownerFilter === 'all' ? undefined : ownerFilter,
    page,
    pageSize,
  });
  
  // Dialogs e Drawers
  const [isFormDialogOpen, setIsFormDialogOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [detailsDrawerClient, setDetailsDrawerClient] = useState<Client | null>(null);
  const [detailsTab, setDetailsTab] = useState<'resumo' | 'documentos' | 'propostas' | 'atividades'>('resumo');

  // Deep-link da busca global: /app/clients?clientId=<id> abre o detalhe.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const clientId = params.get('clientId');
    if (!clientId) return;
    params.delete('clientId');
    const next = params.toString();
    window.history.replaceState({}, '', `${window.location.pathname}${next ? `?${next}` : ''}`);
    void apiClient
      .get<Client>(`/clients/${clientId}`)
      .then((res) => {
        if (res.data?.id) {
          setDetailsDrawerClient(res.data);
          setDetailsTab('resumo');
        }
      })
      .catch(() => undefined);
  }, []);

  // Estatísticas baseadas em ClientStatus (do resultado atual)
  const stats = {
    total: total || clients.length,
    ativos: clients.filter(c => c.status === ClientStatus.CLIENTE).length,
    prospects: clients.filter(c => c.status === ClientStatus.PROSPECT).length,
    leads: clients.filter(c => c.status === ClientStatus.LEAD).length,
  };

  // Handlers
  const handleClientSaved = () => {
    refetch();
    setIsFormDialogOpen(false);
    setEditingClient(null);
  };

  const handleDeleteClient = async (clientId: string) => {
    if (!confirm('Deseja realmente excluir este cliente?')) return;

    try {
      await apiClient.delete(`/clients/${clientId}`);
      toast.success('Cliente excluído!');
      refetch();
    } catch (error) {
      toast.error('Erro ao excluir cliente');
    }
  };

  const handleNewClient = () => {
    setEditingClient(null);
    setIsFormDialogOpen(true);
  };

  const handleEditClient = (client: Client) => {
    setEditingClient(client);
    setIsFormDialogOpen(true);
  };

  const handleViewDetails = (client: Client) => {
    setDetailsDrawerClient(client);
    setDetailsTab('resumo');
  };

  const handleViewClientDocuments = (client: Client) => {
    setDetailsDrawerClient(client);
    setDetailsTab('documentos');
  };

  const handleCreateProposal = (client: Client) => {
    // TODO: Implementar navegação para módulo de Propostas com clientId pré-selecionado
    console.log('Criar proposta para cliente:', client.id);
    toast.info(`Criação de proposta para ${client.contactName}`, {
      description: 'Navegação para módulo de Propostas será implementada',
    });
  };

  return (
    <div className="p-4 md:p-8">
      <PageHeader
        title="Clientes"
        description="Seus clientes, anunciantes e contatos comerciais"
        dataTour="clients-overview"
        actions={
          <>
            <Button variant="outline" className="gap-2" onClick={() => setMarketingOpen(true)}>
              <Mail className="w-4 h-4" />
              E-mail marketing
            </Button>
            <Button className="gap-2" onClick={handleNewClient} data-tour="clients-create">
              <Plus className="w-4 h-4" />
              Novo cliente
            </Button>
          </>
        }
      />

      {!loading && error && (
        <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          Não foi possível carregar os clientes. Tente atualizar a página.
        </div>
      )}

      <StatGrid>
        <StatCard icon={Users} tone="blue" label="Total de clientes" value={stats.total} onClick={() => setStatusFilter('all')} active={statusFilter === 'all'} />
        <StatCard icon={UserCheck} tone="green" label="Clientes ativos" value={stats.ativos} onClick={() => setStatusFilter(ClientStatus.CLIENTE)} active={statusFilter === ClientStatus.CLIENTE} />
        <StatCard icon={Target} tone="violet" label="Prospects" value={stats.prospects} onClick={() => setStatusFilter(ClientStatus.PROSPECT)} active={statusFilter === ClientStatus.PROSPECT} />
        <StatCard icon={Sparkles} tone="amber" label="Leads" value={stats.leads} onClick={() => setStatusFilter(ClientStatus.LEAD)} active={statusFilter === ClientStatus.LEAD} />
      </StatGrid>

      <div className="om-card-table" data-tour="clients-commercial-flow">
        <div data-tour="clients-filters">
          <ClientFiltersBar
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            statusFilter={statusFilter}
            onStatusChange={setStatusFilter}
            ownerFilter={ownerFilter}
            onOwnerChange={setOwnerFilter}
          />
        </div>
        {loading && clients.length === 0 ? (
          <ListSkeleton rows={5} />
        ) : (
          <ClientsTable
            clients={clients}
            onViewDetails={handleViewDetails}
            onEditClient={handleEditClient}
            onViewClientDocuments={handleViewClientDocuments}
            onDeleteClient={handleDeleteClient}
            page={page}
            pageSize={pageSize}
            total={total}
            onPageChange={setPage}
          />
        )}
      </div>

      {/* Dialogs e Drawers */}
      <ClientFormDialog
        open={isFormDialogOpen}
        onOpenChange={(open) => {
          setIsFormDialogOpen(open);
          if (!open) setEditingClient(null);
        }}
        client={editingClient}
        onSave={handleClientSaved}
      />

      <ClientDetailsDrawer
        open={!!detailsDrawerClient}
        onOpenChange={(open) => {
          if (!open) setDetailsDrawerClient(null);
        }}
        client={detailsDrawerClient}
        activeTab={detailsTab}
        onActiveTabChange={setDetailsTab}
        onClientChanged={() => refetch()}
      />

      <MarketingEmailsDialog open={marketingOpen} onOpenChange={setMarketingOpen} />
    </div>
  );
}