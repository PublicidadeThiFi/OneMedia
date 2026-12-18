import { Search } from 'lucide-react';
import { Input } from '../ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../ui/select';
import { Card, CardContent } from '../ui/card';
import { ClientStatus } from '../../types';
import { useClientOwners } from '../../hooks/useClientOwners';
import { FilterChips, ListToolbar, SearchField } from '../om/ListToolbar';

const STATUS_OPTIONS = [
  { value: 'all', label: 'Todos' },
  { value: ClientStatus.LEAD, label: 'Leads' },
  { value: ClientStatus.PROSPECT, label: 'Prospects' },
  { value: ClientStatus.CLIENTE, label: 'Clientes' },
  { value: ClientStatus.INATIVO, label: 'Inativos' },
];

interface ClientFiltersBarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  statusFilter: string;
  onStatusChange: (status: string) => void;
  ownerFilter: string;
  onOwnerChange: (ownerId: string) => void;
}

export function ClientFiltersBar({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusChange,
  ownerFilter,
  onOwnerChange,
}: ClientFiltersBarProps) {
  const { owners } = useClientOwners();

  return (
    <ListToolbar
      left={<FilterChips options={STATUS_OPTIONS} value={statusFilter} onChange={onStatusChange} ariaLabel="Status do cliente" />}
      right={
        <>
          <SearchField value={searchQuery} onChange={onSearchChange} placeholder="Buscar por nome, empresa ou e-mail" />
          <Select value={ownerFilter} onValueChange={onOwnerChange}>
            <SelectTrigger className="w-full lg:w-52">
              <SelectValue placeholder="Responsável" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os responsáveis</SelectItem>
              {owners.map((user) => (
                <SelectItem key={user.id} value={user.id}>
                  {user.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </>
      }
    />
  );
}
