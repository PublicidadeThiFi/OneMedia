import { Edit, Eye, FileText, Trash2, Users } from 'lucide-react';
import { RowActions } from '../om/RowActions';
import { EmptyState } from '../om/EmptyState';
import { avatarColor, initialsOf } from '../om/avatar';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Client, ClientStatus } from '../../types';
import { useClientOwners } from '../../hooks/useClientOwners';
import { clientOriginLabel } from '../../lib/clientOrigin';

interface ClientsTableProps {
  clients: Client[];
  onViewDetails: (client: Client) => void;
  onEditClient: (client: Client) => void;
  onViewClientDocuments: (client: Client) => void;
  onDeleteClient?: (clientId: string) => void;
  page?: number;
  pageSize?: number;
  total?: number;
  onPageChange?: (page: number) => void;
}

export function ClientsTable({
  clients,
  onViewDetails,
  onEditClient,
  onViewClientDocuments,
  onDeleteClient,
  page,
  pageSize,
  total,
  onPageChange,
}: ClientsTableProps) {
  const { ownersById } = useClientOwners();

  const getStatusColor = (status: ClientStatus) => {
    switch (status) {
      case ClientStatus.CLIENTE:
        return 'bg-green-100 text-green-800';
      case ClientStatus.PROSPECT:
        return 'bg-blue-100 text-blue-800';
      case ClientStatus.LEAD:
        return 'bg-yellow-100 text-yellow-800';
      case ClientStatus.INATIVO:
        return 'bg-gray-100 text-gray-800';
    }
  };

  const getStatusLabel = (status: ClientStatus) => {
    switch (status) {
      case ClientStatus.CLIENTE:
        return 'Cliente';
      case ClientStatus.PROSPECT:
        return 'Prospect';
      case ClientStatus.LEAD:
        return 'Lead';
      case ClientStatus.INATIVO:
        return 'Inativo';
    }
  };

  const totalPages =
    total && pageSize ? Math.max(1, Math.ceil(total / pageSize)) : 1;

  return (
    <div className="overflow-x-auto">
      <table className="om-table">
        <thead>
          <tr>
            <th>Contato</th>
            <th>Empresa</th>
            <th>E-mail e telefone</th>
            <th>Status</th>
            <th>Responsável</th>
            <th>Propostas</th>
            <th className="om-table-act"><span className="sr-only">Ações</span></th>
          </tr>
        </thead>
        <tbody>
          {clients.map((client, index) => {
            const owner = client.ownerUserId ? ownersById.get(client.ownerUserId) : null;
            const proposalCount = client.proposalsCount ?? 0;
            const origin = clientOriginLabel(client.origin);

            return (
              <tr key={client.id} className="is-click" onClick={() => onViewDetails(client)}>
                <td>
                  <div className="om-who">
                    <span className="om-who-av" style={{ background: avatarColor(client.companyName || client.contactName) }}>
                      {initialsOf(client.contactName)}
                    </span>
                    <div className="min-w-0">
                      <p className="om-cell-title">{client.contactName}</p>
                      {client.role && <p className="om-cell-sub">{client.role}</p>}
                    </div>
                  </div>
                </td>
                <td>
                  {client.companyName && <p className="om-cell-title om-cell-title--n">{client.companyName}</p>}
                  {client.cnpj && <p className="om-cell-sub">{client.cnpj}</p>}
                  {!client.companyName && !client.cnpj && <span className="om-cell-muted">—</span>}
                </td>
                <td>
                  {client.email && <p className="om-cell-title om-cell-title--n">{client.email}</p>}
                  {client.phone && <p className="om-cell-sub">{client.phone}</p>}
                  {!client.email && !client.phone && <span className="om-cell-muted">—</span>}
                </td>
                <td>
                  <Badge className={getStatusColor(client.status)}>{getStatusLabel(client.status)}</Badge>
                  {origin ? <p className="om-cell-sub">via {origin}</p> : null}
                </td>
                <td className="om-cell-muted">{owner?.name || '—'}</td>
                <td className="om-num">{proposalCount}</td>
                <td className="om-table-act" onClick={(e) => e.stopPropagation()} data-tour={index === 0 ? 'clients-details' : undefined}>
                  <RowActions
                    label="Ações do cliente"
                    actions={[
                      { label: 'Ver detalhes', icon: Eye, onSelect: () => onViewDetails(client) },
                      { label: 'Editar', icon: Edit, onSelect: () => onEditClient(client) },
                      { label: 'Documentos', icon: FileText, onSelect: () => onViewClientDocuments(client) },
                      {
                        label: 'Excluir',
                        icon: Trash2,
                        danger: true,
                        separated: true,
                        hidden: !onDeleteClient,
                        onSelect: () => onDeleteClient?.(client.id),
                      },
                    ]}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      {clients.length === 0 && (
        <EmptyState icon={Users} title="Nenhum cliente encontrado" description="Cadastre um cliente ou ajuste a busca e os filtros." />
      )}

      {/* Paginação simples opcional */}
      {total !== undefined &&
        page !== undefined &&
        pageSize !== undefined &&
        onPageChange && (
          <div className="om-pager">
            <span>
              {total} {total === 1 ? 'cliente' : 'clientes'} · Página {page} de {totalPages}
            </span>
            <div>
              <Button
                variant="outline"
                size="sm"
                disabled={page <= 1}
                onClick={() => onPageChange(page - 1)}
              >
                Anterior
              </Button>
              <Button
                variant="outline"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => onPageChange(page + 1)}
              >
                Próxima
              </Button>
            </div>
          </div>
        )}
    </div>
  );
}