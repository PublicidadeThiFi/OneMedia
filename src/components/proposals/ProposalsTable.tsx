import { Copy, Download, Edit, Eye, Send } from 'lucide-react';
import type { MouseEvent } from 'react';
import { Button } from '../ui/button';
import { Proposal, ProposalStatus } from '../../types';
import apiClient from '../../lib/apiClient';
import { ProposalStatusBadge } from './ProposalStatusBadge';
import { toNumber } from '../../lib/number';
import { RowActions } from '../om/RowActions';
import { avatarColor, initialsOf } from '../om/avatar';

function formatDateBR(value: any): string {
  if (!value) return '-';
  const d = new Date(value as any);
  if (Number.isNaN(d.getTime())) return '-';
  // Usa a parte YYYY-MM-DD (UTC) para evitar o bug de "-1 dia" por timezone.
  const [y, m, dd] = d.toISOString().split('T')[0].split('-');
  return `${dd}/${m}/${y}`;
}

interface ProposalsTableProps {
  proposals: Proposal[];
  onViewDetails: (proposal: Proposal) => void;
  onEditProposal: (proposal: Proposal) => void;
  onSendProposal: (proposal: Proposal) => void;
  onDuplicateProposal?: (proposal: Proposal) => void;
  /** Tutorial aberto com lista vazia: mostra uma proposta fictícia para os passos apontarem. */
  demo?: boolean;
}

export function ProposalsTable({
  proposals,
  onViewDetails,
  onEditProposal,
  onSendProposal,
  onDuplicateProposal,
  demo = false,
}: ProposalsTableProps) {
  if (proposals.length === 0 && demo) {
    return (
      <div className="overflow-x-auto">
        <table className="w-full">
          <thead className="bg-gray-50 border-b border-gray-200">
            <tr>
              <th className="px-6 py-3 text-left text-xs text-gray-500">Proposta</th>
              <th className="px-6 py-3 text-left text-xs text-gray-500">Cliente</th>
              <th className="px-6 py-3 text-left text-xs text-gray-500">Valor</th>
              <th className="px-6 py-3 text-left text-xs text-gray-500">Status</th>
              <th className="px-6 py-3 text-left text-xs text-gray-500">Ações</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-gray-100">
              <td className="px-6 py-4 text-gray-900">
                Campanha de verão (exemplo)
                <span className="ml-2 rounded-full border px-2 py-0.5 text-xs" style={{ borderColor: '#a5b4fc', color: '#4338ca' }}>Exemplo do tutorial</span>
              </td>
              <td className="px-6 py-4 text-gray-600">Cliente Exemplo Ltda.</td>
              <td className="px-6 py-4 text-gray-900">R$ 12.500,00</td>
              <td className="px-6 py-4 text-gray-600">Rascunho</td>
              <td className="px-6 py-4">
                <div className="flex items-center gap-2">
                  <Button type="button" variant="ghost" size="sm" disabled data-tour="proposals-details" aria-label="Ver detalhes">
                    <Eye className="w-4 h-4" />
                  </Button>
                  <Button type="button" variant="ghost" size="sm" disabled data-tour="proposals-sharing" aria-label="Enviar proposta">
                    <Send className="w-4 h-4" />
                  </Button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    );
  }

  if (proposals.length === 0) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500">Nenhuma proposta encontrada</p>
      </div>
    );
  }

  const parseFilename = (contentDisposition?: string | null) => {
    if (!contentDisposition) return null;

    const cd = String(contentDisposition);
    const utf8 = cd.match(/filename\*=(?:UTF-8''|)([^;\n]+)/i);
    if (utf8?.[1]) {
      const raw = utf8[1].trim().replace(/^"|"$/g, '');
      try {
        return decodeURIComponent(raw);
      } catch {
        return raw;
      }
    }

    const basic = cd.match(/filename=([^;\n]+)/i);
    return basic?.[1] ? basic[1].trim().replace(/^"|"$/g, '') : null;
  };

  const downloadProposalPdf = async (proposal: Proposal) => {
    const hash = proposal.publicHash || (proposal as any).public_hash || null;
    const endpoint = hash
      ? `/public/proposals/${encodeURIComponent(hash)}/pdf`
      : `/proposals/${proposal.id}/pdf/file`;

    const res = await apiClient.get<Blob>(endpoint, { responseType: 'blob' });
    const contentDisposition =
      (res.headers?.['content-disposition'] || res.headers?.['Content-Disposition']) as
        | string
        | undefined;

    const fileName = parseFilename(contentDisposition) || `proposta-${proposal.id}.pdf`;
    const blob = new Blob([res.data], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    a.rel = 'noreferrer';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(url);
  };

  return (
    <div className="overflow-x-auto">
      <table className="om-table">
        <thead>
          <tr>
            <th>Proposta</th>
            <th>Cliente</th>
            <th>Valor</th>
            <th>Status</th>
            <th>Validade</th>
            <th className="om-table-act"><span className="sr-only">Ações</span></th>
          </tr>
        </thead>

        <tbody>
          {proposals.map((proposal, index) => {
            const clientName =
              proposal.client?.companyName ||
              proposal.client?.contactName ||
              (proposal as any).clientName ||
              '-';

            const clientContact =
              proposal.client?.companyName ? proposal.client?.contactName : undefined;

            const responsibleName =
              proposal.responsibleUser?.name || (proposal as any).responsibleUserName || '';

            const itemsCount =
              (proposal as any).itemsCount ??
              proposal.items?.length ??
              undefined;
            const itemsLabel =
              typeof itemsCount === 'number' ? `${itemsCount} ${itemsCount === 1 ? 'item' : 'itens'}` : '';
            const isDraft = proposal.status === ProposalStatus.RASCUNHO;

            return (
              <tr key={proposal.id} className="is-click" onClick={() => onViewDetails(proposal)}>
                <td>
                  <p className="om-cell-title">{proposal.title || 'Sem título'}</p>
                  <p className="om-cell-sub">{[itemsLabel, responsibleName].filter(Boolean).join(' · ') || `ID …${proposal.id.slice(-6)}`}</p>
                </td>

                <td>
                  <div className="om-who">
                    <span className="om-who-av" style={{ background: avatarColor(clientName) }}>{initialsOf(clientName)}</span>
                    <div className="min-w-0">
                      <p className="om-cell-title om-cell-title--n">{clientName}</p>
                      {clientContact && <p className="om-cell-sub">{clientContact}</p>}
                    </div>
                  </div>
                </td>

                <td className="om-num">
                  R${' '}
                  {toNumber(proposal.totalAmount, 0).toLocaleString('pt-BR', {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}
                  {proposal.discountPercent != null && proposal.discountPercent > 0 && (
                    <p className="om-cell-good">-{proposal.discountPercent}% de desconto</p>
                  )}
                  {proposal.discountPercent == null &&
                    proposal.discountAmount != null &&
                    proposal.discountAmount > 0 && (
                      <p className="om-cell-good">
                        -R${' '}
                        {toNumber(proposal.discountAmount, 0).toLocaleString('pt-BR', {
                          minimumFractionDigits: 2,
                          maximumFractionDigits: 2,
                        })}
                      </p>
                    )}
                </td>

                <td>
                  <ProposalStatusBadge status={proposal.status} />
                </td>

                <td className="om-cell-muted">{formatDateBR(proposal.validUntil)}</td>

                <td className="om-table-act" onClick={(e: MouseEvent) => e.stopPropagation()} data-tour={index === 0 ? 'proposals-details' : undefined}>
                  <div data-tour={index === 0 ? 'proposals-sharing' : undefined} className="inline-flex">
                  <RowActions
                    label="Ações da proposta"
                    actions={[
                      { label: 'Ver detalhes', icon: Eye, onSelect: () => onViewDetails(proposal) },
                      { label: 'Editar', icon: Edit, onSelect: () => onEditProposal(proposal), hidden: !isDraft },
                      { label: 'Enviar proposta', icon: Send, onSelect: () => onSendProposal(proposal), hidden: !isDraft },
                      { label: 'Duplicar', icon: Copy, onSelect: () => onDuplicateProposal?.(proposal), hidden: !onDuplicateProposal },
                      {
                        label: 'Baixar PDF',
                        icon: Download,
                        onSelect: () => {
                          downloadProposalPdf(proposal).catch((error) => console.error('Erro ao baixar proposta:', error));
                        },
                      },
                    ]}
                  />
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
