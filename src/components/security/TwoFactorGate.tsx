import { ShieldCheck } from 'lucide-react';
import { useNavigation } from '../../contexts/NavigationContext';
import { useAuth } from '../../contexts/AuthContext';
import { TwoFactorSetupFlow, formatDeadline } from '../settings/TwoFactorCard';
import type { AuthUser } from '../../types/auth';

/** Administrativo sem 2FA depois do prazo: só a configuração, nada mais do painel. */
export function TwoFactorRequiredScreen() {
  const { logout } = useAuth();
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 p-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-5 h-5 text-indigo-600" />
          <h1 className="text-base font-semibold text-gray-900">Ligue a verificação em duas etapas</h1>
        </div>
        <p className="text-sm text-gray-600">
          Para proteger a empresa, o perfil Administrativo precisa da verificação em duas etapas. Depois de ligar, o
          painel abre normalmente.
        </p>
        <TwoFactorSetupFlow onDone={() => window.location.reload()} />
        <button type="button" onClick={logout} className="w-full text-sm text-gray-500 hover:text-gray-700">
          Sair
        </button>
      </div>
    </div>
  );
}

export function needsTwoFactorSetup(user: AuthUser | null | undefined): boolean {
  return !!user && !!user.twoFactorRequired && !user.twoFactorEnabled;
}

/** Aviso para o Administrativo antes do prazo da 2FA obrigatória. */
export function TwoFactorDeadlineBanner() {
  const { user } = useAuth();
  const navigate = useNavigation();
  if (!user || user.twoFactorEnabled || user.twoFactorRequired || !user.twoFactorRequiredFrom) return null;
  const deadline = new Date(user.twoFactorRequiredFrom);
  if (Number.isNaN(deadline.getTime()) || deadline.getTime() <= Date.now()) return null;
  return (
    <div className="px-4 md:px-8 py-2.5 border-b border-indigo-100 bg-indigo-50 text-sm text-indigo-900 flex flex-wrap items-center gap-x-3 gap-y-1">
      <span>
        A partir de {formatDeadline(user.twoFactorRequiredFrom)}, o perfil Administrativo vai precisar da verificação em
        duas etapas para entrar.
      </span>
      <button
        type="button"
        onClick={() => navigate('/app/settings?tab=profile')}
        className="font-medium underline hover:no-underline"
      >
        Ligar agora
      </button>
    </div>
  );
}
