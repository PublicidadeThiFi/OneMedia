import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '../ui/card';
import { Button } from '../ui/button';
import { Badge } from '../ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../ui/dialog';
import { Plus, Edit, Crown, Mail, RotateCw, X, ShieldCheck } from 'lucide-react';
import apiClient from '../../lib/apiClient';
import { getApiError } from '../../lib/getApiError';
import { UserPermissionsDialog, AREA_OPTIONS, type AreaPermissions } from './UserPermissionsDialog';
import { Input } from '../ui/input';
import { User, UserRoleType, UserStatus, TwoFactorType } from '../../types';
import { UserInviteDialog } from './UserInviteDialog';
import { UserEditDialog } from './UserEditDialog';
import { toast } from 'sonner';
import { useUsers } from '../../hooks/useUsers';
import { useAuth } from '../../contexts/AuthContext';

type PendingInvite = {
  id: string;
  email: string;
  name: string;
  roles: string[];
  status: 'PENDING' | 'EXPIRED' | 'ACCEPTED' | 'REVOKED';
  expiresAt: string;
};

export function UsersSettings() {
  const { user: authUser } = useAuth();
  const currentUserId = authUser?.id || '';
  const currentUserRoles = authUser?.roles || [];
  const canManageUsers = Boolean(authUser?.isSuperAdmin || currentUserRoles.includes(UserRoleType.ADMINISTRATIVO));

  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const { users, loading, error, refetch, inviteUser, updateUser, updateUserStatus, updateUserRoles } = useUsers({ search: debouncedSearch });
  const [isInviteDialogOpen, setIsInviteDialogOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editingUserRoles, setEditingUserRoles] = useState<UserRoleType[]>([]);
  const [invites, setInvites] = useState<PendingInvite[]>([]);
  const [inviteBusy, setInviteBusy] = useState<string | null>(null);
  const [permUser, setPermUser] = useState<User | null>(null);
  const [transferUser, setTransferUser] = useState<User | null>(null);
  const [transferPassword, setTransferPassword] = useState('');
  const [transferBusy, setTransferBusy] = useState(false);
  const isOwnerUser = (u: User) => Boolean(((u as unknown) as { isOwner?: boolean }).isOwner);
  const iAmOwner = users.some((u) => u.id === currentUserId && isOwnerUser(u));

  const loadInvites = async () => {
    try {
      const { data } = await apiClient.get<PendingInvite[]>('/users/invites');
      setInvites(Array.isArray(data) ? data : []);
    } catch {
      setInvites([]);
    }
  };
  useEffect(() => {
    if (canManageUsers) void loadInvites();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canManageUsers]);

  const resendInvite = async (id: string) => {
    setInviteBusy(id);
    try {
      await apiClient.post(`/users/invites/${encodeURIComponent(id)}/resend`);
      toast.success('Convite reenviado. O link anterior deixou de valer.');
      await loadInvites();
    } catch (e) {
      toast.error(getApiError(e, 'Não foi possível reenviar.').message);
    } finally {
      setInviteBusy(null);
    }
  };
  const revokeInvite = async (id: string) => {
    setInviteBusy(id);
    try {
      await apiClient.delete(`/users/invites/${encodeURIComponent(id)}`);
      toast.success('Convite cancelado.');
      await loadInvites();
    } catch (e) {
      toast.error(getApiError(e, 'Não foi possível cancelar.').message);
    } finally {
      setInviteBusy(null);
    }
  };
  const savePermissions = async (permissions: AreaPermissions) => {
    if (!permUser) return;
    try {
      await apiClient.patch(`/users/${encodeURIComponent(permUser.id)}/permissions`, { permissions });
      toast.success('Permissões salvas. Valem a partir da próxima ação da pessoa.');
      setPermUser(null);
      await refetch();
    } catch (e) {
      toast.error(getApiError(e, 'Não foi possível salvar as permissões.').message);
    }
  };
  const confirmTransfer = async () => {
    if (!transferUser) return;
    setTransferBusy(true);
    try {
      await apiClient.post(`/users/${encodeURIComponent(transferUser.id)}/transfer-ownership`, { password: transferPassword });
      toast.success(`${transferUser.name} agora é o Dono da empresa.`);
      setTransferUser(null);
      setTransferPassword('');
      await refetch();
    } catch (e) {
      toast.error(getApiError(e, 'Não foi possível transferir a posse.').message);
    } finally {
      setTransferBusy(false);
    }
  };

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const getRoleColor = (role: UserRoleType): string => {
    switch (role) {
      case UserRoleType.ADMINISTRATIVO:
        return 'bg-red-100 text-red-800';
      case UserRoleType.FINANCEIRO:
        return 'bg-green-100 text-green-800';
      case UserRoleType.COMERCIAL:
        return 'bg-blue-100 text-blue-800';
      case UserRoleType.TI:
        return 'bg-purple-100 text-purple-800';
    }
  };

  const getRoleLabel = (role: UserRoleType): string => {
    switch (role) {
      case UserRoleType.ADMINISTRATIVO:
        return 'Administrativo';
      case UserRoleType.FINANCEIRO:
        return 'Financeiro';
      case UserRoleType.COMERCIAL:
        return 'Comercial';
      case UserRoleType.TI:
        return 'TI';
    }
  };

  const getTwoFactorTypeLabel = (type?: TwoFactorType): string => {
    if (!type) return '-';
    switch (type) {
      case TwoFactorType.TOTP:
        return 'TOTP';
      case TwoFactorType.EMAIL:
        return 'Email';
      case TwoFactorType.SMS:
        return 'SMS';
    }
  };

  const handleInviteSave = async (data: { user: Partial<User>; roles: UserRoleType[] }) => {
    if (!data.user.name || !data.user.email) {
      toast.error('Nome e e-mail são obrigatórios.');
      return;
    }
    if (!data.roles || data.roles.length === 0) {
      toast.error('Selecione pelo menos um perfil.');
      return;
    }
    try {
      await apiClient.post('/users/invites', { name: data.user.name, email: data.user.email, roles: data.roles });
      toast.success(`Convite enviado para ${data.user.email}. O link vale por 72 horas.`);
      setIsInviteDialogOpen(false);
      await loadInvites();
    } catch (e) {
      toast.error(getApiError(e, 'Falha ao enviar o convite.').message);
    }
  };

  const handleEditSave = async (
    payload: { updates: Partial<User>; status?: UserStatus; roles: UserRoleType[] }
  ) => {
    try {
      if (!editingUser) return;
      const targetId = editingUser.id;

      // Last-admin guard: prevent removing ADMINISTRATIVO if it would leave zero
      const previousHadAdmin = editingUserRoles.includes(UserRoleType.ADMINISTRATIVO);
      const nextHasAdmin = payload.roles.includes(UserRoleType.ADMINISTRATIVO);
      if (previousHadAdmin && !nextHasAdmin) {
        const adminCount = users.reduce((acc, u) => {
          const roles: UserRoleType[] = (((u as unknown) as any).roles || []) as UserRoleType[];
          return acc + (roles.includes(UserRoleType.ADMINISTRATIVO) ? 1 : 0);
        }, 0);
        if (adminCount <= 1) {
          toast.error('Não é possível remover o último usuário Administrativo da empresa.');
          return;
        }
      }

      if (payload.status && payload.status !== editingUser.status) {
        if (targetId === currentUserId && payload.status === UserStatus.INACTIVE) {
          toast.error('Você não pode desativar seu próprio usuário.');
          return;
        }
        await updateUserStatus(targetId, payload.status);
      }

      const { updates } = payload;
      if (updates && Object.keys(updates).length > 0) {
        await updateUser(targetId, updates);
      }

      if (payload.roles) {
        await updateUserRoles(targetId, payload.roles);
      }

      toast.success('Usuário atualizado com sucesso.');
      setEditingUser(null);
      await refetch();
    } catch (e) {
      toast.error(getApiError(e, 'Falha ao atualizar usuário.').message);
    }
  };

  const toggleUserStatus = async (u: User) => {
    try {
      if (u.id === currentUserId && u.status === UserStatus.ACTIVE) {
        toast.error('Você não pode desativar seu próprio usuário.');
        return;
      }
      const newStatus = u.status === UserStatus.ACTIVE ? UserStatus.INACTIVE : UserStatus.ACTIVE;
      await updateUserStatus(u.id, newStatus);
      toast.success(`Usuário ${newStatus === UserStatus.ACTIVE ? 'ativado' : 'desativado'}.`);
      await refetch();
    } catch (e) {
      toast.error(getApiError(e, 'Falha ao alterar status do usuário.').message);
    }
  };

  if (!canManageUsers) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Usuários da empresa</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            Apenas usuários com o perfil <strong>ADMINISTRATIVO</strong> podem gerenciar usuários e acessos.
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle>Usuários da empresa</CardTitle>
            <Dialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen}>
              <DialogTrigger asChild>
                <Button className="gap-2">
                  <Plus className="w-4 h-4" />
                  Convidar pessoa
                </Button>
              </DialogTrigger>
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>Convidar pessoa para a equipe</DialogTitle>
                </DialogHeader>
                <UserInviteDialog open={isInviteDialogOpen} onOpenChange={setIsInviteDialogOpen} onSave={handleInviteSave} />
              </DialogContent>
            </Dialog>
          </div>
        </CardHeader>
        <CardContent>
          <p className="mb-4 text-sm text-gray-600">
            A pessoa recebe um e-mail com um link (válido por 72 horas), completa o cadastro e cria a própria senha.
            Convites pendentes contam no limite de usuários do plano.
          </p>
          {invites.length > 0 && (
            <div className="mb-5 rounded-lg border border-blue-100 bg-blue-50/50 p-3">
              <p className="mb-2 text-sm font-medium text-gray-800">Convites pendentes</p>
              <div className="space-y-2">
                {invites.map((inv) => (
                  <div key={inv.id} className="flex flex-col gap-2 rounded-md bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="flex items-center gap-2 text-sm font-medium text-gray-900">
                        <Mail className="h-4 w-4 text-blue-600" /> {inv.name} · <span className="truncate font-normal text-gray-600">{inv.email}</span>
                      </p>
                      <p className="text-xs text-gray-500">
                        {inv.roles.map((r) => getRoleLabel(r as UserRoleType)).join(', ')} ·{' '}
                        {inv.status === 'EXPIRED'
                          ? 'venceu, reenvie para renovar'
                          : `vence em ${new Date(inv.expiresAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" disabled={inviteBusy === inv.id} onClick={() => void resendInvite(inv.id)}>
                        <RotateCw className="mr-1 h-3.5 w-3.5" /> Reenviar
                      </Button>
                      <Button variant="ghost" size="sm" disabled={inviteBusy === inv.id} onClick={() => void revokeInvite(inv.id)}>
                        <X className="mr-1 h-3.5 w-3.5" /> Cancelar
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="mb-4">
            <input
              className="w-full border rounded px-3 py-2"
              placeholder="Buscar por nome ou email"
              value={search}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearch(e.target.value)}
            />
          </div>
          {loading && (
            <div className="p-3 mb-4 rounded bg-gray-50 text-gray-700">Carregando usuários...</div>
          )}
          {error && (
            <div className="p-3 mb-4 rounded bg-red-50 text-red-700">Erro ao carregar usuários.</div>
          )}
          <div className="space-y-4">
            {users.map((user) => {
              const roles: UserRoleType[] = (((user as unknown) as any).roles || []) as UserRoleType[];

              return (
                <Card key={user.id}>
                  <CardContent className="pt-6">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <div className="w-12 h-12 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center">
                            {user.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <h4 className="flex items-center gap-2 text-gray-900">
                              {user.name}
                              {isOwnerUser(user) && (
                                <Badge className="gap-1 bg-amber-100 text-amber-800">
                                  <Crown className="h-3 w-3" /> Dono
                                </Badge>
                              )}
                            </h4>
                            <p className="text-sm text-gray-600">{user.email}</p>
                            {user.phone && (
                              <p className="text-sm text-gray-500">{user.phone}</p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 mb-3">
                          <span className="text-sm text-gray-600">Perfis (UserRole):</span>
                          {roles.map((role) => (
                            <Badge key={role} className={getRoleColor(role)}>
                              {getRoleLabel(role)}
                            </Badge>
                          ))}
                          {roles.length === 0 && (
                            <span className="text-sm text-gray-500">Sem perfis definidos</span>
                          )}
                        </div>
                        {(() => {
                          const perms = (((user as unknown) as { permissions?: AreaPermissions | null }).permissions) || null;
                          const limited = perms ? AREA_OPTIONS.filter((a) => perms[a.id]) : [];
                          if (!limited.length) return null;
                          return (
                            <p className="mb-3 text-xs text-amber-800">
                              Restrições:{' '}
                              {limited.map((a) => `${a.label} (${perms?.[a.id] === 'view' ? 'só ver' : 'sem acesso'})`).join(' · ')}
                            </p>
                          );
                        })()}

                        <div className="grid grid-cols-2 gap-4 text-sm mb-3">
                          <div>
                            <span className="text-gray-600">Status: </span>
                            <Badge
                              className={
                                user.status === UserStatus.ACTIVE
                                  ? 'bg-green-100 text-green-800'
                                  : 'bg-gray-100 text-gray-800'
                              }
                            >
                              {user.status === UserStatus.ACTIVE ? 'Ativo' : 'Inativo'}
                            </Badge>
                          </div>
                          <div>
                            <span className="text-gray-600">2FA: </span>
                            {user.twoFactorEnabled ? (
                              <Badge className="bg-green-100 text-green-800">
                                Habilitado ({getTwoFactorTypeLabel(user.twoFactorType)})
                              </Badge>
                            ) : (
                              <Badge variant="outline">Desabilitado</Badge>
                            )}
                          </div>
                        </div>

                        {user.lastLoginAt && (
                          <p className="text-xs text-gray-500">
                            Último acesso:{' '}
                            {new Date(user.lastLoginAt).toLocaleString('pt-BR', {
                              day: '2-digit',
                              month: '2-digit',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => { setEditingUser(user); setEditingUserRoles(roles); }}
                        >
                          <Edit className="w-4 h-4" />
                        </Button>
                        {!isOwnerUser(user) && user.id !== currentUserId && (
                          <Button variant="outline" size="sm" onClick={() => setPermUser(user)} title="Permissões por área">
                            <ShieldCheck className="w-4 h-4" />
                          </Button>
                        )}
                        {!isOwnerUser(user) && (
                          <Button variant="outline" size="sm" onClick={() => toggleUserStatus(user)}>
                            {user.status === UserStatus.ACTIVE ? 'Desativar' : 'Ativar'}
                          </Button>
                        )}
                        {iAmOwner && !isOwnerUser(user) && user.status === UserStatus.ACTIVE && roles.includes(UserRoleType.ADMINISTRATIVO) && (
                          <Button variant="ghost" size="sm" onClick={() => { setTransferUser(user); setTransferPassword(''); }}>
                            <Crown className="mr-1 h-3.5 w-3.5" /> Tornar Dono
                          </Button>
                        )}
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="mt-6 p-4 bg-blue-50 rounded-lg">
            <p className="text-sm text-blue-900 mb-2">💡 Perfis de usuário</p>
            <p className="text-sm text-blue-700">
              <strong>ADMINISTRATIVO:</strong> Configura empresa, inventário, Mídia Kit, gerencia
              usuários
              <br />
              <strong>FINANCEIRO:</strong> Acesso total ao módulo Financeiro (Cobranças, Fluxo de
              Caixa, Relatórios)
              <br />
              <strong>COMERCIAL:</strong> Propostas, Clientes, Campanhas, Mensagens, Reservas
              <br />
              <strong>TI:</strong> Integrações (API, Webhooks, WhatsApp), logs técnicos
              <br />
              <strong>Dono:</strong> quem cadastrou a empresa (ou recebeu a posse). Tem acesso total e não pode ser rebaixado.
              <br />
              Use o escudo ao lado de cada pessoa para deixar áreas só para ver ou sem acesso.
            </p>
          </div>
        </CardContent>
      </Card>

      <UserPermissionsDialog
        open={!!permUser}
        userName={permUser?.name ?? ''}
        initial={(((permUser as unknown) as { permissions?: AreaPermissions | null }) || {}).permissions}
        onClose={() => setPermUser(null)}
        onSave={savePermissions}
      />

      <Dialog open={!!transferUser} onOpenChange={(o) => !o && setTransferUser(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Transferir a posse da empresa</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-gray-600">
            <strong>{transferUser?.name}</strong> passa a ser o Dono: não pode ser rebaixado nem desativado por outros
            administradores. Você continua Administrativo. Digite sua senha para confirmar.
          </p>
          <Input type="password" value={transferPassword} onChange={(e) => setTransferPassword(e.target.value)} placeholder="Sua senha" autoComplete="current-password" />
          <div className="mt-2 flex justify-end gap-2">
            <Button variant="outline" onClick={() => setTransferUser(null)} disabled={transferBusy}>Cancelar</Button>
            <Button onClick={() => void confirmTransfer()} disabled={transferBusy || !transferPassword}>
              {transferBusy ? 'Transferindo…' : 'Transferir posse'}
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog de edição */}
      {editingUser && (
        <UserEditDialog
          open={!!editingUser}
          onOpenChange={(open) => !open && setEditingUser(null)}
          user={editingUser}
          currentRoles={((((editingUser as unknown) as any).roles) || []) as UserRoleType[]}
          onSave={handleEditSave}
        />
      )}
    </>
  );
}
