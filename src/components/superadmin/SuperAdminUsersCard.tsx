import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Badge } from '../ui/badge';
import { Crown, LogOut, Lock, Unlock, RotateCw, Search } from 'lucide-react';
import { toast } from 'sonner';
import { apiClient } from '../../lib/apiClient';
import { getApiError } from '../../lib/getApiError';

type CompanyRow = { id: string; name: string; cnpj: string | null; usersLimit: number | null; usersCount: number };
type UserRow = {
  id: string;
  name: string;
  email: string;
  status: 'ACTIVE' | 'INACTIVE';
  roles: string[];
  permissions: Record<string, 'view' | 'none'> | null;
  isOwner: boolean;
  lastLoginAt: string | null;
};
type InviteRow = { id: string; name: string; email: string; status: string; expiresAt: string };
type Detail = { company: { id: string; name: string; usersLimit: number | null }; users: UserRow[]; invites: InviteRow[] };

const ROLE_LABEL: Record<string, string> = {
  ADMINISTRATIVO: 'Administrativo',
  COMERCIAL: 'Comercial',
  FINANCEIRO: 'Financeiro',
  TI: 'TI',
};

/**
 * Super Admin: usuários de qualquer empresa. Só ver, reenviar convite,
 * bloquear acesso suspeito e encerrar sessões (não cria usuários nas empresas).
 */
export function SuperAdminUsersCard() {
  const [q, setQ] = useState('');
  const [companies, setCompanies] = useState<CompanyRow[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<Detail | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const search = async (term = q) => {
    try {
      const { data } = await apiClient.get<CompanyRow[]>('/superadmin/users/companies', {
        params: { q: term.trim() || undefined },
      });
      setCompanies(Array.isArray(data) ? data : []);
    } catch (e) {
      toast.error(getApiError(e, 'Não foi possível buscar empresas.').message);
    }
  };
  const open = async (companyId: string) => {
    setSelected(companyId);
    try {
      const { data } = await apiClient.get<Detail>(`/superadmin/users/companies/${encodeURIComponent(companyId)}`);
      setDetail(data);
    } catch (e) {
      toast.error(getApiError(e, 'Não foi possível carregar os usuários.').message);
    }
  };
  useEffect(() => {
    void search('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const act = async (key: string, path: string, ok: string) => {
    setBusy(key);
    try {
      await apiClient.post(path);
      toast.success(ok);
      if (selected) await open(selected);
    } catch (e) {
      toast.error(getApiError(e, 'Não foi possível concluir.').message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Usuários das empresas</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <p className="text-gray-600">
          Veja quem tem acesso a cada empresa. Aqui você pode reenviar convites, bloquear um acesso suspeito e encerrar as
          sessões abertas de alguém. Quem cria e ajusta usuários é o administrador de cada empresa, em Configurações ›
          Usuários.
        </p>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void search();
          }}
        >
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Empresa, CNPJ ou e-mail de um usuário" />
          <Button type="submit" variant="outline" className="gap-1">
            <Search className="h-4 w-4" /> Buscar
          </Button>
        </form>
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <div className="max-h-96 space-y-1 overflow-y-auto rounded-lg border p-1">
            {companies.length === 0 && <p className="p-3 text-gray-500">Nenhuma empresa encontrada.</p>}
            {companies.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => void open(c.id)}
                className={`w-full rounded-md px-3 py-2 text-left ${selected === c.id ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-gray-50'}`}
              >
                <span className="block font-medium">{c.name}</span>
                <span className="text-xs text-gray-500">
                  {c.usersCount} usuário(s){c.usersLimit != null ? ` de ${c.usersLimit}` : ''}
                </span>
              </button>
            ))}
          </div>
          <div className="space-y-3">
            {!detail && <p className="text-gray-500">Escolha uma empresa.</p>}
            {detail && (
              <>
                <p className="font-medium text-gray-900">{detail.company.name}</p>
                {detail.users.map((u) => (
                  <div
                    key={u.id}
                    className="flex flex-col gap-2 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 font-medium text-gray-900">
                        {u.name}
                        {u.isOwner && (
                          <Badge className="gap-1 bg-amber-100 text-amber-800">
                            <Crown className="h-3 w-3" /> Dono
                          </Badge>
                        )}
                        {u.status === 'INACTIVE' && <Badge className="bg-gray-200 text-gray-700">Bloqueado/inativo</Badge>}
                      </p>
                      <p className="truncate text-xs text-gray-600">{u.email}</p>
                      <p className="text-xs text-gray-500">
                        {u.roles.map((r) => ROLE_LABEL[r] ?? r).join(', ') || 'Sem perfil'}
                        {u.lastLoginAt ? ` · último acesso ${new Date(u.lastLoginAt).toLocaleString('pt-BR')}` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={busy === `s${u.id}`}
                        onClick={() => void act(`s${u.id}`, `/superadmin/users/${u.id}/end-sessions`, 'Sessões encerradas.')}
                      >
                        <LogOut className="mr-1 h-3.5 w-3.5" /> Encerrar sessões
                      </Button>
                      {u.status === 'ACTIVE' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-red-700"
                          disabled={busy === `b${u.id}`}
                          onClick={() =>
                            void act(`b${u.id}`, `/superadmin/users/${u.id}/block`, 'Acesso bloqueado e sessões encerradas.')
                          }
                        >
                          <Lock className="mr-1 h-3.5 w-3.5" /> Bloquear
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy === `u${u.id}`}
                          onClick={() => void act(`u${u.id}`, `/superadmin/users/${u.id}/unblock`, 'Acesso liberado.')}
                        >
                          <Unlock className="mr-1 h-3.5 w-3.5" /> Desbloquear
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
                {detail.invites.length > 0 && (
                  <div className="rounded-lg border border-blue-100 bg-blue-50/50 p-3">
                    <p className="mb-2 font-medium">Convites pendentes</p>
                    {detail.invites.map((inv) => (
                      <div key={inv.id} className="flex items-center justify-between gap-2 py-1">
                        <span className="truncate">
                          {inv.name} · {inv.email} {inv.status === 'EXPIRED' ? '(vencido)' : ''}
                        </span>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={busy === `i${inv.id}`}
                          onClick={() =>
                            void act(
                              `i${inv.id}`,
                              `/superadmin/users/companies/${detail.company.id}/invites/${inv.id}/resend`,
                              'Convite reenviado.',
                            )
                          }
                        >
                          <RotateCw className="mr-1 h-3.5 w-3.5" /> Reenviar
                        </Button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
