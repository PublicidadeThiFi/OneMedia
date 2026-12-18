import { SlidersHorizontal } from 'lucide-react';
import { Button } from '../ui/button';
import { ProposalStatus } from '../../types';
import { FilterChips, ListToolbar, SearchField } from '../om/ListToolbar';

interface ProposalFiltersBarProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusChange: (value: string) => void;
  onOpenAdvancedFilters: () => void;
}

const STATUS_OPTIONS = [
  { value: 'all', label: 'Todas' },
  { value: ProposalStatus.RASCUNHO, label: 'Rascunhos' },
  { value: ProposalStatus.ENVIADA, label: 'Enviadas' },
  { value: ProposalStatus.APROVADA, label: 'Aprovadas' },
  { value: ProposalStatus.REPROVADA, label: 'Reprovadas' },
  { value: ProposalStatus.EXPIRADA, label: 'Expiradas' },
];

export function ProposalFiltersBar({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusChange,
  onOpenAdvancedFilters,
}: ProposalFiltersBarProps) {
  return (
    <ListToolbar
      dataTour="proposals-filters"
      left={<FilterChips options={STATUS_OPTIONS} value={statusFilter} onChange={onStatusChange} ariaLabel="Status da proposta" />}
      right={
        <>
          <SearchField value={searchQuery} onChange={onSearchChange} placeholder="Buscar por título ou cliente" />
          <Button type="button" variant="outline" className="gap-2" onClick={onOpenAdvancedFilters}>
            <SlidersHorizontal className="w-4 h-4" />
            Filtros
          </Button>
        </>
      }
    />
  );
}
