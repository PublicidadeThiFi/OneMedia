/**
 * AuthContext - Global authentication state
 *
 * Gerencia sessão, login, 2FA e logout
 */

import {
  createContext,
  useContext,
  useState,
  ReactNode,
  useEffect,
} from 'react';
import { useNavigation } from '../contexts/NavigationContext';
import apiClient, { publicApiClient } from '../lib/apiClient';
import { clearAccessState } from '../lib/accessControl';
import { clearStoredTokens, getStoredTokens, storeTokens } from '../lib/authStorage';
import { resumePendingBillingCheckout } from '../lib/billingCheckout';
import {
  AuthUser,
  AuthTokens,
  LoginCredentials,
  TwoFactorPayload,
} from '../types/auth';

interface AuthContextValue {
  user: AuthUser | null;
  tokens: AuthTokens | null;
  isAuthenticated: boolean;
  /**
   * True when the provider has finished bootstrapping the session.
   * While false, the app should NOT redirect to /login yet.
   */
  authReady: boolean;
  requiresTwoFactor: boolean;
  pendingEmail: string | null;
  loading: boolean;
  login: (credentials: LoginCredentials) => Promise<void>;
  verifyTwoFactor: (payload: TwoFactorPayload) => Promise<void>;
  /** Login social com 2FA: guarda o desafio e leva para o passo do código. */
  startTwoFactorChallenge: (challenge: string, next?: string | null) => void;
  /** Sai do passo do código (volta para senha). */
  cancelTwoFactor: () => void;
  /**
   * Used by /oauth-callback. Stores tokens, fetches /auth/me and updates state.
   * Does NOT perform navigation.
   */
  completeOAuthLogin: (tokens: AuthTokens) => Promise<AuthUser>;
  /** Refresh /auth/me and update user state (keeps current tokens). */
  refreshMe: () => Promise<AuthUser | null>;
  logout: () => void;
}

/**
 * Formato real da resposta da API de auth:
 * - /api/auth/login
 * - /api/auth/verify-2fa
 *
 * Ela pode devolver:
 *  A) requiresTwoFactor + email
 *  B) user + tokens.{accessToken, refreshToken}
 *  (mantendo compatibilidade com access_token / refresh_token na raiz)
 */
type AuthResponse = {
  requiresTwoFactor?: boolean;
  email?: string;
  challenge?: string;

  // Versão “flat” (compatibilidade)
  access_token?: string;
  accessToken?: string;
  refresh_token?: string;
  refreshToken?: string;

  // Versão aninhada (formato atual da sua API)
  user?: {
    id: string;
    email: string;
    name: string;
    companyId: string | null;
    isSuperAdmin?: boolean;
    twoFactorEnabled?: boolean;
    roles?: import('../types').UserRoleType[];
  };
  tokens?: {
    accessToken?: string;
    refreshToken?: string;
  };
};

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined
);

export function AuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigation();
  const [user, setUser] = useState<AuthUser | null>(null);
  const [tokens, setTokens] = useState<AuthTokens | null>(null);
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [pendingEmail, setPendingEmail] = useState<string | null>(null);
  const [pendingChallenge, setPendingChallenge] = useState<string | null>(null);
  const [pendingRemember, setPendingRemember] = useState(false);
  const [pendingNext, setPendingNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [authReady, setAuthReady] = useState(false);

  const fetchMe = async (): Promise<AuthUser> => {
    const response = await apiClient.get<AuthUser>('/auth/me', { params: { _ts: Date.now() } });
    return response.data;
  };

  const setSessionFromTokens = async (newTokens: AuthTokens, opts?: { remember?: boolean }): Promise<AuthUser> => {
    clearAccessState();
    storeTokens(newTokens, { remember: !!opts?.remember });
    setTokens(newTokens);

    try {
      const me = await fetchMe();
      setUser(me);
      setRequiresTwoFactor(false);
      setPendingEmail(null);
      setPendingChallenge(null);
      setPendingNext(null);
      setAuthReady(true);
      return me;
    } catch (err) {
      clearStoredTokens();
      setUser(null);
      setTokens(null);
      throw err;
    }
  };

  // Tenta carregar usuário atual ao montar, se houver tokens persistidos no navegador
  useEffect(() => {
    const stored = getStoredTokens();

    if (!stored?.accessToken && !stored?.refreshToken) {
      setAuthReady(true);
      return;
    }

    const fetchCurrentUser = async () => {
      try {
        setLoading(true);
        const me = await fetchMe();
        setUser(me);
        setTokens(getStoredTokens() ?? stored);
      } catch {
        clearStoredTokens();
        setUser(null);
        setTokens(null);
      } finally {
        setLoading(false);
        setAuthReady(true);
      }
    };

    void fetchCurrentUser();
  }, []);

  /**
   * Helper para extrair tokens em QUALQUER formato aceito
   */
  const extractTokens = (data: AuthResponse): AuthTokens | null => {
    const access =
      data.access_token ??
      data.accessToken ??
      data.tokens?.accessToken ??
      null;

    const refresh =
      data.refresh_token ??
      data.refreshToken ??
      data.tokens?.refreshToken ??
      null;

    if (!access || !refresh) {
      return null;
    }

    return {
      accessToken: access,
      refreshToken: refresh,
    };
  };

  const login = async (credentials: LoginCredentials) => {
    setLoading(true);
    try {
      // Avoid getting stuck due to a stale local blocked state (e.g. after trial ended, then got exempt/unblocked).
      clearAccessState();
      // Use public client so we never send a stale Authorization header during login.
      const response = await publicApiClient.post<AuthResponse>(
        '/auth/login',
        credentials
      );
      const data = response.data;

      // Caso 2FA
      if (data?.requiresTwoFactor) {
        if (!data.challenge) {
          throw new Error('Não foi possível iniciar a verificação em duas etapas. Tente de novo.');
        }
        setRequiresTwoFactor(true);
        setPendingEmail(data.email || credentials.email);
        setPendingChallenge(data.challenge);
        setPendingRemember(!!credentials.rememberMe);
        setPendingNext(null);
        return;
      }

      // Extrai tokens (formato flat ou tokens.{...})
      const extracted = extractTokens(data);
      if (!extracted) {
        throw new Error(
          'A API não retornou tokens de autenticação em /auth/login.'
        );
      }

      // Salva tokens respeitando o modo de persistência escolhido
      const authenticatedUser = await setSessionFromTokens(extracted, { remember: !!credentials.rememberMe });

      if (authenticatedUser.companyId && authenticatedUser.onboardingCompleted !== false) {
        try {
          const redirected = await resumePendingBillingCheckout();
          if (redirected) return;
        } catch (checkoutError) {
          console.warn('[auth] Checkout pendente não pôde ser retomado.', checkoutError);
        }
      }

      // Garante a barra final: GitHub Pages costuma canonizar "/app" -> "/app/".
      navigate('/app/');
    } finally {
      setLoading(false);
    }
  };

  const verifyTwoFactor = async (payload: TwoFactorPayload) => {
    setLoading(true);
    try {
      clearAccessState();
      // Use public client so we never send a stale Authorization header during 2FA verification.
      const challenge = payload.challenge || pendingChallenge;
      if (!challenge) {
        throw new Error('O tempo para digitar o código acabou. Entre de novo.');
      }
      const response = await publicApiClient.post<AuthResponse>(
        '/auth/verify-2fa',
        { challenge, code: payload.code.trim() }
      );
      const data = response.data;

      const extracted = extractTokens(data);
      if (!extracted) {
        throw new Error(
          'A API não retornou tokens de autenticação em /auth/verify-2fa.'
        );
      }

      const next = pendingNext;
      const authenticatedUser = await setSessionFromTokens(extracted, { remember: pendingRemember });
      if (authenticatedUser.onboardingCompleted === false) {
        navigate('/cadastro');
        return;
      }
      if (authenticatedUser.companyId) {
        try {
          const redirected = await resumePendingBillingCheckout();
          if (redirected) return;
        } catch (checkoutError) {
          console.warn('[auth] Checkout pendente não pôde ser retomado após 2FA.', checkoutError);
        }
      }
      navigate(next || '/app/');
    } finally {
      setLoading(false);
    }
  };

  const startTwoFactorChallenge = (challenge: string, next?: string | null) => {
    setRequiresTwoFactor(true);
    setPendingEmail(null);
    setPendingChallenge(challenge);
    setPendingRemember(false);
    setPendingNext(next || null);
  };

  const cancelTwoFactor = () => {
    setRequiresTwoFactor(false);
    setPendingEmail(null);
    setPendingChallenge(null);
    setPendingNext(null);
  };

  const completeOAuthLogin = async (newTokens: AuthTokens) => {
    setLoading(true);
    try {
      return await setSessionFromTokens(newTokens, { remember: false });
    } finally {
      setLoading(false);
    }
  };

  const refreshMe = async () => {
    const stored = getStoredTokens();
    if (!stored?.accessToken && !stored?.refreshToken) {
      setUser(null);
      setTokens(null);
      setAuthReady(true);
      return null;
    }

    setLoading(true);
    try {
      const me = await fetchMe();
      setUser(me);
      setTokens(getStoredTokens() ?? stored);
      setAuthReady(true);
      return me;
    } catch {
      clearStoredTokens();
      setUser(null);
      setTokens(null);
      setAuthReady(true);
      return null;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      await apiClient.post('/auth/logout', {
        refreshToken: getStoredTokens()?.refreshToken ?? undefined,
      });
    } catch {
      // ignora erro de logout
    }
    clearAccessState();
    clearStoredTokens();
    setUser(null);
    setTokens(null);
    setRequiresTwoFactor(false);
    setPendingEmail(null);
    setPendingChallenge(null);
    setAuthReady(true);
    navigate('/login');
  };

  const value: AuthContextValue = {
    user,
    tokens,
    isAuthenticated: !!user && !!tokens,
    authReady,
    requiresTwoFactor,
    pendingEmail,
    loading,
    login,
    verifyTwoFactor,
    startTwoFactorChallenge,
    cancelTwoFactor,
    completeOAuthLogin,
    refreshMe,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
