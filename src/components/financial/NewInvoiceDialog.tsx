import { useEffect, useState } from 'react';
import { Receipt, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import apiClient from '../../lib/apiClient';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../ui/dialog';
import { Button } from '../ui/button';
import type { BillingInvoice, Client } from '../../types';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreate: (payload: { clientId: string; amount: number; dueDate: string }) => Promise<BillingInvoice>;
  onCreated: (invoice: BillingInvoice) => void;
}

const inputCls = 'mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm';

function inDays(n: number) {
  const d = new Date(Date.now() + n * 86_400_000 - 3 * 3_600_000);
  return d.toISOString().slice(0, 10);
}

/**
 * Fatura avulsa: para serviços que não vêm de uma campanha (impressão,
 * confecção, assinatura) ou para um teste de nota fiscal.
 */
export function NewInvoiceDialog({ open, onOpenChange, onCreate, onCreated }: Props) {
  const [search, setSearch] = useState('');
  const [clients, setClients] = useState<Client[]>([]);
  const [clientId, setClientId] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(inDays(7));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    const t = setTimeout(() => {
      apiClient
        .get<Client[] | { data: Client[] }>('/clients', { params: { search: search.trim() || undefined, pageSize: 20 } })
        .then((res) => {
          if (!alive) return;
          setClients(Array.isArray(res.data) ? res.data : res.data.data ?? []);
        })
        .catch(() => undefined);
    }, 300);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [open, search]);

  useEffect(() => {
    if (open) {
      setSearch('');
      setClientId('');
      setAmount('');
      setDueDate(inDays(7));
    }
  }, [open]);

  const value = Number(String(amount).replace(/\./g, '').replace(',', '.'));
  const canSave = !!clientId && Number.isFinite(value) && value > 0 && !!dueDate && !saving;

  const save = async () => {
    setSaving(true);
    try {
      const created = await onCreate({ clientId, amount: Math.round(value * 100) / 100, dueDate: `${dueDate}T12:00:00.000Z` });
      toast.success('Fatura criada.');
      onCreated(created);
    } catch (e: any) {
      const m = e?.response?.data?.message;
      toast.error(Array.isArray(m) ? m.join(' ') : m || 'Não foi possível criar a fatura.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader icon={Receipt} iconTone="green">
          <DialogTitle>Nova fatura avulsa</DialogTitle>
        </DialogHeader>
        <div className="text-sm text-gray-600">
          Para cobrar um serviço que não vem de uma campanha, como impressão, confecção ou assinatura. Depois de criar, você gera a cobrança e a
          nota fiscal pelo botão "Cobrança e NF".
        </div>
        <label className="block text-sm text-gray-700">
          Cliente
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar pelo nome" className={inputCls} />
        </label>
        <div className="max-h-48 overflow-y-auto rounded border border-gray-200 divide-y">
          {clients.length === 0 ? (
            <div className="p-3 text-sm text-gray-500">Nenhum cliente encontrado.</div>
          ) : (
            clients.map((c) => (
              <button
                type="button"
                key={c.id}
                onClick={() => setClientId(c.id)}
                className={`w-full text-left px-3 py-2 text-sm hover:bg-gray-50 ${clientId === c.id ? 'bg-indigo-50 text-indigo-800' : ''}`}
              >
                {c.companyName || c.contactName}
                {c.companyName && c.contactName ? <span className="text-gray-500"> · {c.contactName}</span> : null}
                {c.cnpj ? <span className="text-gray-500"> · {c.cnpj}</span> : null}
              </button>
            ))
          )}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm text-gray-700">
            Valor (R$)
            <input value={amount} onChange={(e) => setAmount(e.target.value)} inputMode="decimal" placeholder="ex.: 5,00" className={inputCls} />
          </label>
          <label className="text-sm text-gray-700">
            Vencimento
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls} />
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={!canSave} onClick={save}>
            {saving && <Loader2 className="w-4 h-4 mr-1 animate-spin" />} Criar fatura
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
