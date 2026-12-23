import { useMemo, useState, type ChangeEvent, type ReactNode } from 'react';
import { Card, CardContent } from './ui/card';
import { Input } from './ui/input';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from './ui/select';
import { Badge } from './ui/badge';
import { Search, Filter, Calendar } from 'lucide-react';
import { ActivityLog, ActivityResourceType } from '../types';
import { useActivityLogs } from '../hooks/useActivityLogs';

type ActionOption = {
  value: string;
  label: string;
  group: string;
};

const humanizeEnumLike = (s: string) => {
  const raw = (s || '').trim();
  if (!raw) return raw;

  // If it's already a human phrase (contains spaces or accents), keep.
  if (/\s/.test(raw) || /[áàâãéêíóôõúç]/i.test(raw)) return raw;

  // Traduz as palavras mais comuns (ex.: MEDIA_UNIT_UPDATE → "Alteração: face").
  const words: Record<string, string> = {
    MEDIA: '', POINT: 'ponto', UNIT: 'face', CLIENT: 'cliente', CAMPAIGN: 'campanha', PROPOSAL: 'proposta',
    RESERVATION: 'reserva', BILLING: 'cobrança', INVOICE: 'fatura', SUBSCRIPTION: 'assinatura', MARKETPLACE: 'Marketplace',
    MESSAGE: 'mensagem', INQUIRY: 'pedido', PROFILE: 'perfil', REPORT: 'denúncia', EMAIL: 'e-mail', DOCUMENT: 'documento',
    IMAGE: 'imagem', VIDEO: 'vídeo', PHOTO: 'foto', PROOF: 'comprovação', CHECKIN: 'check-in', ASSET: 'arquivo',
    ASSISTANT: 'assistente', CHAT: 'conversa', API: 'API', KEY: 'chave', WEBHOOK: 'webhook', USER: 'usuário',
    CASH: '', TRANSACTION: 'lançamento', STATUS: 'status', SETTINGS: 'configurações', ACCOUNT: 'conta', COMPANY: 'empresa',
    CREATE: '@Criação', CREATED: '@Criação', UPDATE: '@Alteração', UPDATED: '@Alteração', DELETE: '@Exclusão',
    DELETED: '@Exclusão', UPLOAD: '@Envio', SENT: '@Envio', CANCEL: '@Cancelamento', CANCELED: '@Cancelamento',
    REVOKED: '@Revogação', CONFIRM: '@Confirmação', CONFIRMED: '@Confirmação', SUBMITTED: '@Recebimento',
    CONVERTED: '@Conversão', DOWNLOAD: '@Download', EXPORTED: '@Exportação', ANONYMIZED: '@Anonimização',
    RENEWED: '@Renovação', DUPLICATE: '@Duplicação', IMPORT: '@Importação', MARK: '@Marcação', PAID: 'paga',
  };
  const parts = raw.toUpperCase().split('_').filter(Boolean);
  if (parts.length && parts.every((w) => w in words)) {
    const verbs = parts.filter((w) => words[w].startsWith('@')).map((w) => words[w].slice(1));
    const nouns = parts.filter((w) => !words[w].startsWith('@')).map((w) => words[w]).filter(Boolean);
    const phrase = verbs.length ? `${verbs.join(' e ')}: ${nouns.join(' › ')}` : nouns.join(' ');
    if (phrase.trim()) return phrase.charAt(0).toUpperCase() + phrase.slice(1);
  }

  const spaced = raw
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (m) => m.toUpperCase());

  return spaced;
};

const actionMeta = (action: string): { label: string; group: string } => {
  const a = (action || '').trim();
  const upper = a.toUpperCase();

  // Friendly labels for the most common actions
  const direct: Record<string, string> = {
    CASH_TRANSACTION_CREATE: 'Transação criada',
    CASH_TRANSACTION_UPDATE: 'Transação atualizada',
    CASH_TRANSACTION_DELETE: 'Transação excluída',
    BILLING_INVOICE_MARK_PAID: 'Fatura marcada como paga',
    MEDIA_POINT_IMPORT: 'Inventário importado',
    MEDIA_POINT_CREATE: 'Ponto de mídia criado',
    MEDIA_POINT_DELETE: 'Ponto de mídia excluído',
    MEDIA_POINT_IMAGE_UPLOAD: 'Imagem do ponto enviada',
    MEDIA_UNIT_CREATE: 'Unidade criada',
    CLIENT_CREATE: 'Cliente criado',
    CLIENT_DELETE: 'Cliente excluído',
    CLIENT_DOCUMENT_UPLOAD: 'Documento do cliente enviado',
    RESERVATION_CREATE: 'Reserva criada',
    RESERVATION_CANCEL: 'Reserva cancelada',
    RESERVATION_STATUS_UPDATE: 'Status da reserva atualizado',
    CAMPAIGN_CREATE: 'Campanha criada',
    PUBLIC_PROPOSAL_APPROVE: 'Proposta aprovada (portal público)',
    PUBLIC_PROPOSAL_REJECT: 'Proposta recusada (portal público)',
    PUBLIC_PROPOSAL_MESSAGE: 'Mensagem recebida (portal público)',
    CREATE_SUPER_ADMIN: 'Conta do dono criada',
    CREATE_SUBSCRIPTION: 'Assinatura criada',
    COMPLETE_OAUTH_ONBOARDING: 'Cadastro com Google concluído',
    LGPD_ACCOUNT_DELETED: 'Conta excluída (LGPD)',
    LGPD_CLIENT_EXPORTED: 'Dados do cliente exportados (LGPD)',
    LGPD_CLIENT_ANONYMIZED: 'Dados do cliente apagados (LGPD)',
    CAMPAIGN_CANCEL_INADIMPLENCIA: 'Campanha cancelada por falta de pagamento',
    NFSE_EMIT_REQUEST: 'Nota fiscal solicitada',
    NFSE_CANCEL_REQUEST: 'Cancelamento de nota fiscal solicitado',
    COMPANY_CLOSURE_PURGED: 'Dados da empresa apagados após encerramento',
    COMPANY_CLOSURE_REQUESTED: 'Encerramento da empresa pedido',
    COMPANY_CLOSURE_REACTIVATED: 'Empresa reativada',
    COMPANY_OWNER_TRANSFER: 'Dono da empresa trocado',
    USER_INVITE_CREATE: 'Convite de usuário enviado',
    USER_INVITE_RESEND: 'Convite de usuário reenviado',
    USER_INVITE_REVOKE: 'Convite de usuário cancelado',
    USER_INVITE_ACCEPT: 'Convite de usuário aceito',
    USER_STATUS_CHANGE: 'Usuário bloqueado ou reativado',
    USER_ROLES_CHANGE: 'Perfil do usuário alterado',
    USER_PERMISSIONS_CHANGE: 'Permissões do usuário alteradas',
    SUPERADMIN_USER_BLOCK: 'Usuário bloqueado pela OneMedia',
    SUPERADMIN_USER_UNBLOCK: 'Usuário reativado pela OneMedia',
    SUPERADMIN_USER_END_SESSIONS: 'Acessos do usuário encerrados pela OneMedia',
    BILLING_PURCHASE_APPROVED: 'Pagamento da assinatura aprovado',
    BILLING_PURCHASE_REFUSED: 'Pagamento da assinatura recusado',
    BILLING_PURCHASE_RECONCILED: 'Pagamento da assinatura confirmado',
    BILLING_SUBSCRIPTION_RENEWED: 'Assinatura renovada',
    BILLING_SUBSCRIPTION_RENEWAL_REFUSED: 'Renovação da assinatura recusada',
    BILLING_SUBSCRIPTION_CANCELED: 'Assinatura cancelada',
    BILLING_INVOICE_CREATE: 'Fatura criada',
    BILLING_INVOICE_UPDATE: 'Fatura atualizada',
    BILLING_INVOICE_ASAAS_CHARGE: 'Cobrança da fatura gerada',
    BILLING_INVOICE_ASAAS_CHARGE_CANCEL: 'Cobrança da fatura cancelada',
    BILLING_INVOICE_ASAAS_CHARGE_AUTO_UPDATE: 'Cobrança da fatura atualizada automaticamente',
    BILLING_INVOICE_ASAAS_CHARGE_AUTO_CANCEL: 'Cobrança da fatura cancelada automaticamente',
    BILLING_KIT_DOWNLOAD: 'Kit de faturamento baixado',
    CASH_TRANSACTION_CREATE_BATCH: 'Transações criadas em lote',
    CASH_TRANSACTION_TRUNCATE_RECURRING: 'Transação recorrente encerrada',
    FISCAL_ASAAS_CONNECT: 'Conta Asaas conectada',
    FISCAL_ASAAS_DISCONNECT: 'Conta Asaas desconectada',
    FISCAL_SETTINGS_UPDATE: 'Configurações fiscais atualizadas',
    MEDIA_POINT_UPDATE: 'Ponto de mídia atualizado',
    MEDIA_POINT_DUPLICATE: 'Ponto de mídia duplicado',
    MEDIA_POINT_VIDEO_UPLOAD: 'Vídeo do ponto enviado',
    MEDIA_POINT_ASSET_DELETE: 'Arquivo do ponto excluído',
    MEDIA_UNIT_UPDATE: 'Unidade atualizada',
    MEDIA_UNIT_DELETE: 'Unidade excluída',
    MEDIA_UNIT_IMAGE_UPLOAD: 'Imagem da unidade enviada',
    MEDIA_UNIT_VIDEO_UPLOAD: 'Vídeo da unidade enviado',
    MEDIA_UNIT_ASSET_DELETE: 'Arquivo da unidade excluído',
    CLIENT_UPDATE: 'Cliente atualizado',
    CLIENT_EMAIL_SENT: 'E-mail enviado ao cliente',
    CLIENT_EMAIL_CHECKING_SENT: 'Comprovação enviada ao cliente por e-mail',
    CLIENT_EMAIL_SETTINGS_UPDATE: 'E-mails automáticos ao cliente configurados',
    MARKETING_EMAIL_QUEUED: 'E-mail marketing programado',
    CAMPAIGN_UPDATE: 'Campanha atualizada',
    CAMPAIGN_STATUS_UPDATE: 'Status da campanha atualizado',
    CAMPAIGN_CHECKIN_CONFIRM: 'Check-in da campanha confirmado',
    CAMPAIGN_CHECKIN_PHOTO_UPLOAD: 'Foto de check-in enviada',
    CAMPAIGN_PROOF_PHOTO_UPLOAD: 'Foto de comprovação enviada',
    CAMPAIGN_PROOF_PHOTO_DELETE: 'Foto de comprovação excluída',
    CAMPAIGN_CHECKING_REPORT_PDF: 'Relatório de comprovação gerado',
    D12_MARKETPLACE_DOOH_DRAFT_CREATED: 'Rascunho da programação da campanha criado',
    OPERATIONAL_RECURRENCE_CONFIRM: 'Bloqueio recorrente criado',
    MARKETPLACE_ENABLED: 'Marketplace ligado',
    MARKETPLACE_DISABLED: 'Marketplace desligado',
    MARKETPLACE_PROFILE_UPDATED: 'Perfil do Marketplace atualizado',
    MARKETPLACE_MESSAGE_SENT: 'Mensagem enviada no Marketplace',
    MARKETPLACE_INQUIRY_SUBMITTED: 'Solicitação recebida no Marketplace',
    MARKETPLACE_INQUIRY_STATUS_UPDATED: 'Status da solicitação do Marketplace atualizado',
    MARKETPLACE_INQUIRY_CONVERTED: 'Solicitação do Marketplace virou proposta',
    MARKETPLACE_INQUIRY_CANCELED: 'Solicitação do Marketplace cancelada',
    MARKETPLACE_REPORT_CREATED: 'Denúncia recebida no Marketplace',
    MARKETPLACE_REPORT_REVIEWED: 'Denúncia do Marketplace analisada',
    MARKETPLACE_REPORT_REVIEWED_AND_POINT_SUSPENDED: 'Denúncia analisada e ponto suspenso',
    API_KEY_CREATED: 'Chave de API criada',
    API_KEY_REVOKED: 'Chave de API cancelada',
    WEBHOOK_CREATED: 'Webhook criado',
    WEBHOOK_DELETED: 'Webhook excluído',
    WEBHOOK_SECRET_ROTATED: 'Segredo do webhook trocado',
    OUTBOX_MANUAL_REPLAY: 'Processamento repetido manualmente',
    ASSISTANT_CHAT: 'Conversa com o Guaxi',
    ASSISTANT_ACTION: 'Ação feita pelo Guaxi',
    ASSISTANT_HISTORY_RESET: 'Conversa com o Guaxi apagada',
    ASSISTANT_ASSET_STAGED: 'Arquivo enviado ao Guaxi',
    ASSISTANT_ASSET_CONFIRMED: 'Arquivo do Guaxi confirmado',
    ASSISTANT_ASSET_CLEANUP: 'Arquivos temporários do Guaxi apagados',
    ASSISTANT_MAINTENANCE_RUN: 'Limpeza automática do Guaxi',
    ASSISTANT_CAMPAIGN_SCENARIOS_GENERATE: 'Cenários de campanha gerados pelo Guaxi',
    ASSISTANT_CAMPAIGN_PLAN_EVALUATE: 'Plano de campanha avaliado pelo Guaxi',
    ASSISTANT_CAMPAIGN_MATERIALIZE: 'Campanha criada pelo Guaxi',
  };

  const label = direct[upper] ?? humanizeEnumLike(a);

  const group = (() => {
    if (
      upper.startsWith('CASH_TRANSACTION') ||
      upper.startsWith('BILLING_INVOICE') ||
      upper.startsWith('FINANC')
    )
      return 'Financeiro';
    if (upper.startsWith('MEDIA_') || upper.startsWith('INVENT') || upper.startsWith('MEDIA POINT'))
      return 'Inventário';
    if (upper.startsWith('CLIENT_')) return 'Clientes';
    if (upper.startsWith('PROPOS') || upper.startsWith('PUBLIC_PROPOSAL') || a.toLowerCase().includes('proposta'))
      return 'Propostas';
    if (upper.startsWith('RESERVATION_')) return 'Reservas';
    if (upper.startsWith('CAMPAIGN_')) return 'Campanhas';
    if (a.toLowerCase().includes('portal')) return 'Portal público';
    if (upper.startsWith('USER_') || upper.startsWith('SUPERADMIN_USER') || upper === 'COMPANY_OWNER_TRANSFER') return 'Usuários';
    if (upper.startsWith('BILLING_PURCHASE') || upper.startsWith('BILLING_SUBSCRIPTION')) return 'Assinatura';
    if (upper.startsWith('MARKETPLACE_')) return 'Marketplace';
    return 'Outros';
  })();

  return { label, group };
};

const humanizeChangedField = (field: string) => {
  const map: Record<string, string> = {
    tags: 'Tags',
    isPaid: 'Pago',
    amount: 'Valor',
    date: 'Data',
    description: 'Descrição',
    partnerName: 'Parceiro',
    categoryId: 'Categoria',
    paymentType: 'Tipo de pagamento',
    paymentMethod: 'Modo de pagamento',
    flowType: 'Tipo de transação',
    mediaPointId: 'Ponto de mídia',
  };
  return map[field] ?? humanizeEnumLike(field);
};

export function Activities() {
  // Estados para filtros
  const [searchTerm, setSearchTerm] = useState('');
  const [resourceFilter, setResourceFilter] = useState<ActivityResourceType | 'ALL'>('ALL');
  const [actionFilter, setActionFilter] = useState<string | 'ALL'>('ALL');

  // Carregar logs via hook (fonte de verdade)
  const { logs: allLogs, loading, error } = useActivityLogs({});

  // Ordenar por data (mais recentes primeiro)
  const sortedLogs = useMemo(() => {
    return [...allLogs].sort((a, b) => {
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [allLogs]);

  // Obter listas dinâmicas para dropdowns
  const availableResourceTypes = useMemo(() => {
    const set = new Set<ActivityResourceType>();
    (allLogs as ActivityLog[]).forEach((log) => set.add(log.resourceType));
    return Array.from(set.values());
  }, [allLogs]);

  const availableActions = useMemo<ActionOption[]>(() => {
    const map = new Map<string, ActionOption>();
    (allLogs as ActivityLog[]).forEach((log) => {
      const meta = actionMeta(log.action);
      map.set(log.action, { value: log.action, label: meta.label, group: meta.group });
    });

    const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' });
    return Array.from(map.values()).sort((a, b) => {
      const g = collator.compare(a.group, b.group);
      if (g !== 0) return g;
      return collator.compare(a.label, b.label);
    });
  }, [allLogs]);

  // Aplicar filtros
  const filteredLogs = useMemo(() => {
    let filtered = [...sortedLogs];

    // Filtro de resourceType
    if (resourceFilter !== 'ALL') {
      filtered = filtered.filter(log => log.resourceType === resourceFilter);
    }

    // Filtro de action
    if (actionFilter !== 'ALL') {
      filtered = filtered.filter(log => log.action === actionFilter);
    }

    // Filtro de busca por texto
    if (searchTerm.trim()) {
      const query = searchTerm.toLowerCase();
      filtered = filtered.filter((log) => {
        const detailsStr = log.details ? JSON.stringify(log.details).toLowerCase() : '';
        const actionLabel = actionMeta(log.action).label.toLowerCase();
        const resourceName = (log.resourceName ?? '').toLowerCase();
        const userName = (log.userName ?? '').toLowerCase();
        const userEmail = (log.userEmail ?? '').toLowerCase();

        return (
          log.action.toLowerCase().includes(query) ||
          actionLabel.includes(query) ||
          log.resourceType.toLowerCase().includes(query) ||
          resourceName.includes(query) ||
          userName.includes(query) ||
          userEmail.includes(query) ||
          detailsStr.includes(query)
        );
      });
    }

    return filtered;
  }, [sortedLogs, resourceFilter, actionFilter, searchTerm]);

  // Funções auxiliares para UI
  
const getResourceColor = (resource: ActivityResourceType): string => {
  switch (resource) {
    case ActivityResourceType.CLIENTE:
      return 'bg-blue-100 text-blue-800';
    case ActivityResourceType.PROPOSTA:
      return 'bg-purple-100 text-purple-800';
    case ActivityResourceType.CAMPANHA:
      return 'bg-teal-100 text-teal-800';
    case ActivityResourceType.RESERVA:
      return 'bg-cyan-100 text-cyan-800';
    case ActivityResourceType.MIDIA:
      return 'bg-green-100 text-green-800';
    case ActivityResourceType.FINANCEIRO:
      return 'bg-emerald-100 text-emerald-800';
    case ActivityResourceType.USUARIO:
      return 'bg-orange-100 text-orange-800';
    case ActivityResourceType.ASSINATURA:
      return 'bg-red-100 text-red-800';
    case ActivityResourceType.NF:
      return 'bg-yellow-100 text-yellow-800';
    case ActivityResourceType.INTEGRACAO:
      return 'bg-indigo-100 text-indigo-800';
    default:
      return 'bg-gray-100 text-gray-800';
  }
};

  
const getResourceLabel = (resource: ActivityResourceType): string => {
  switch (resource) {
    case ActivityResourceType.CLIENTE:
      return 'Cliente';
    case ActivityResourceType.PROPOSTA:
      return 'Proposta';
    case ActivityResourceType.CAMPANHA:
      return 'Campanha';
    case ActivityResourceType.RESERVA:
      return 'Reserva';
    case ActivityResourceType.MIDIA:
      return 'Mídia';
    case ActivityResourceType.FINANCEIRO:
      return 'Financeiro';
    case ActivityResourceType.USUARIO:
      return 'Usuário';
    case ActivityResourceType.ASSINATURA:
      return 'Assinatura';
    case ActivityResourceType.NF:
      return 'NF';
    case ActivityResourceType.INTEGRACAO:
      return 'Integração';
    default:
      return resource;
  }
};

  const formatDateTime = (date: Date | string): string => {
    return new Date(date).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  };

  const renderDetails = (log: ActivityLog): ReactNode => {
    const d = log.details as any;
    if (!d) return null;

    // Some older logs may store details as a string.
    if (typeof d === 'string') {
      return <p className="text-sm text-gray-700">{d}</p>;
    }

    const blocks: ReactNode[] = [];

    if (Array.isArray(d.changedFields) && d.changedFields.length) {
      blocks.push(
        <div key="changedFields" className="flex flex-wrap items-center gap-2">
          <span className="text-sm text-gray-700">Campos alterados:</span>
          {d.changedFields.map((f: string) => (
            <Badge key={f} className="bg-gray-100 text-gray-800">
              {humanizeChangedField(f)}
            </Badge>
          ))}
        </div>
      );
    }

    // Common generic keys
    const maybePairs: Array<{ k: string; label: string }> = [
      { k: 'message', label: 'Mensagem' },
      { k: 'filename', label: 'Arquivo' },
      { k: 'fileName', label: 'Arquivo' },
      { k: 'status', label: 'Status' },
      { k: 'count', label: 'Quantidade' },
    ];

    for (const p of maybePairs) {
      if (d?.[p.k] !== undefined && d?.[p.k] !== null && !Array.isArray(d?.[p.k]) && typeof d?.[p.k] !== 'object') {
        blocks.push(
          <div key={p.k} className="text-sm text-gray-700">
            <span className="font-medium">{p.label}:</span> {String(d[p.k])}
          </div>
        );
      }
    }

    if (!blocks.length) return null;
    return <div className="space-y-2">{blocks}</div>;
  };

  return (
    <div className="p-8">
      <div className="mb-8" data-tour="activities-feed">
        <h1 className="text-2xl font-semibold text-gray-900 mb-2">Atividades</h1>
        <p className="text-gray-600">Histórico de ações realizadas no sistema</p>
      </div>

      {loading && (
        <div className="mb-4 text-sm text-gray-600">Carregando atividades...</div>
      )}
      {!loading && error && (
        <div className="mb-4 text-sm text-red-600">Erro ao carregar atividades.</div>
      )}

      {/* Filtros */}
      <Card className="mb-6" data-tour="activities-filters">
        <CardContent className="p-6">
          <div className="flex flex-col md:flex-row gap-4">
            {/* Campo de busca */}
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Buscar por nome, ação ou detalhes..."
                value={searchTerm}
                onChange={(e: ChangeEvent<HTMLInputElement>) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>

            {/* Dropdown de Recursos */}
            <Select
              value={resourceFilter}
              onValueChange={(value: string) => setResourceFilter(value as ActivityResourceType | 'ALL')}
            >
              <SelectTrigger className="w-full md:w-48">
                <Filter className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Recurso" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todos os recursos</SelectItem>
                {availableResourceTypes.map((type) => (
                  <SelectItem key={type} value={type}>
                    {getResourceLabel(type)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            {/* Dropdown de Ações */}
            <Select
              value={actionFilter}
              onValueChange={(value: string) => setActionFilter(value)}
            >
              <SelectTrigger className="w-full md:w-48">
                <Calendar className="h-4 w-4 mr-2" />
                <SelectValue placeholder="Ações" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Todas as ações</SelectItem>
                <SelectSeparator />

                {(() => {
                  const groups = new Map<string, ActionOption[]>();
                  availableActions.forEach((opt) => {
                    const arr = groups.get(opt.group) ?? [];
                    arr.push(opt);
                    groups.set(opt.group, arr);
                  });

                  const ordered = Array.from(groups.entries());
                  return ordered.flatMap(([group, opts], idx) => {
                    const items: ReactNode[] = [];
                    if (idx > 0) items.push(<SelectSeparator key={`${group}-sep`} />);
                    items.push(
                      <SelectGroup key={group}>
                        <SelectLabel>{group}</SelectLabel>
                        {opts.map((opt) => (
                          <SelectItem key={opt.value} value={opt.value}>
                            {opt.label}
                          </SelectItem>
                        ))}
                      </SelectGroup>
                    );
                    return items;
                  });
                })()}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Lista de Atividades */}
      <div className="space-y-4">
        {filteredLogs.length === 0 ? (
          <Card>
            <CardContent className="p-12 text-center">
              <p className="text-gray-500">
                Nenhuma atividade encontrada com os filtros selecionados.
              </p>
            </CardContent>
          </Card>
        ) : (
          filteredLogs.map((log: ActivityLog) => {
            const meta = actionMeta(log.action);
            const detailsNode = renderDetails(log);
            const actor = (log.userName || log.userEmail || '').trim() || 'Sistema';
            return (
            <Card key={log.id} className="hover:shadow-md transition-shadow" data-tour="activities-details">
              <CardContent className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    {/* Cabeçalho: chip + ação */}
                    <div className="flex items-center gap-3 mb-2">
                      <Badge className={getResourceColor(log.resourceType)}>
                        {getResourceLabel(log.resourceType)}
                      </Badge>
                      <div className="flex flex-col">
                        <h3 className="text-gray-900">{meta.label}</h3>
                      </div>
                    </div>

                    {/* Referência (sem IDs) */}
                    {log.resourceName && (
                      <p className="text-sm text-gray-700 mb-3">
                        <span className="font-medium">Referência:</span> {log.resourceName}
                      </p>
                    )}

                    {/* Detalhes */}
                    {detailsNode && (
                      <div className="p-3 bg-gray-50 rounded-lg mb-3">
                        {detailsNode}
                      </div>
                    )}

                    {/* Rodapé: usuário e data */}
                    <div className="flex items-center gap-4 text-xs text-gray-500">
                      <span>Usuário: {actor}</span>
                      <span>•</span>
                      <span>{formatDateTime(log.createdAt)}</span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
            );
          })
        )}
      </div>

      {/* Nota */}
      <div className="mt-6 p-4 bg-blue-50 rounded-lg" data-tour="activities-audit">
        <p className="text-sm text-blue-900 mb-1">💡 Auditoria</p>
        <p className="text-sm text-blue-700">
          Esta tela é somente leitura e mostra um histórico de ações realizadas no sistema.
          Use os filtros acima para encontrar rapidamente uma ação ou um recurso.
        </p>
      </div>
    </div>
  );
}
