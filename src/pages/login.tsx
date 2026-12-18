import { useEffect, useMemo, useState } from 'react';
import { useNavigation } from '../contexts/NavigationContext';
import { useAuth } from '../contexts/AuthContext';
import { LoginForm } from '../components/login/LoginForm';
import { TwoFactorStep } from '../components/login/TwoFactorStep';
import { SocialAuthButtons } from '../components/auth/SocialAuthButtons';
import { LoginCredentials, TwoFactorPayload } from '../types/auth';
import { publicApiClient } from '../lib/apiClient';
import { getApiError } from '../lib/getApiError';
import { clearAccessState } from '../lib/accessControl';
import { clearStoredTokens } from '../lib/authStorage';
import { stripOAuthErrorParams } from '../lib/urlSecurity';
import { appendRetryAfter } from '../lib/retryAfter';
import { appendInternalReturnUrl, readInternalReturnUrl } from '../lib/internalReturnUrl';
import { SiteSimpleHeader } from '../components/site/SiteSimpleHeader';
import './login-page.css';

type ResendVerificationResponse = {
  message?: string;
  retryAfterSeconds?: number;
};

export default function Login() {
  const navigate = useNavigation();
  const { login, verifyTwoFactor, cancelTwoFactor, startTwoFactorChallenge, requiresTwoFactor, pendingEmail } = useAuth();

  // Login pelo Google com 2FA: o retorno guarda o desafio e traz para cá.
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem('onemedia:mfa-challenge');
      if (!raw) return;
      sessionStorage.removeItem('onemedia:mfa-challenge');
      const parsed = JSON.parse(raw) as { challenge?: string; next?: string | null; at?: number };
      if (parsed?.challenge && Date.now() - Number(parsed.at || 0) < 5 * 60 * 1000) {
        startTwoFactorChallenge(parsed.challenge, parsed.next ?? null);
      }
    } catch {
      /* ignora */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [isLoading, setIsLoading] = useState(false);
  // "Sou dono do negócio" x "Sou da equipe": mesma autenticação, só muda a orientação.
  const [audience, setAudience] = useState<'owner' | 'team'>(() => {
    try {
      return window.localStorage.getItem('onemedia:login-audience') === 'team' ? 'team' : 'owner';
    } catch {
      return 'owner';
    }
  });
  const chooseAudience = (value: 'owner' | 'team') => {
    setAudience(value);
    try {
      window.localStorage.setItem('onemedia:login-audience', value);
    } catch {
      /* sem armazenamento */
    }
  };
  const [error, setError] = useState<string | null>(null);
  const [lastEmailAttempt, setLastEmailAttempt] = useState<string>('');
  const [emailNotVerified, setEmailNotVerified] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendInfo, setResendInfo] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState<number>(0);

  // OAuth errors can be redirected back to /login (depending on the /oauth-callback behavior).
  useEffect(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      const code = p.get('oauth_error') || p.get('error');
      const desc = p.get('oauth_error_description') || p.get('error_description');
      if (!code) return;

      const c = String(code);
      const friendly =
        c === 'OAUTH_ACCESS_DENIED'
          ? 'Você cancelou o login social.'
          : c === 'OAUTH_PROVIDER_CONFLICT'
            ? 'Essa conta do provedor já está vinculada a outra conta. Use o mesmo Google utilizado anteriormente.'
            : c === 'OAUTH_EMAIL_ALREADY_IN_USE'
              ? 'Este e-mail já está em uso por outra conta.'
              : c === 'OAUTH_ID_TOKEN_INVALID'
                ? 'Não foi possível validar o login social. Tente novamente.'
                : c === 'OAUTH_SESSION_INVALID'
                  ? 'Sessão do login social expirou. Tente novamente.'
                  : 'Não foi possível autenticar com Google.';

      setError((prev) => prev || (desc ? `${friendly}\n${desc}` : friendly));
      stripOAuthErrorParams('/login');
    } catch {
      // ignore
    }
  }, []);

  // Captcha (Turnstile Managed)
  const [captchaSiteKey, setCaptchaSiteKey] = useState<string>(() => {
    return ((import.meta as any).env?.VITE_TURNSTILE_SITE_KEY as string | undefined) || '';
  });

  // Safety: some users can arrive here with a stale persisted "blocked" state.
  useEffect(() => {
    clearAccessState();
  }, []);

  // Prefer getting siteKey from the public config endpoint (same approach used in checkout).
  // Fallback: VITE_TURNSTILE_SITE_KEY.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const resp = await publicApiClient.get('/public/menu/config');
        const data = resp?.data as any;
        const key =
          data?.captcha?.siteKey ||
          data?.turnstile?.siteKey ||
          data?.siteKey ||
          data?.captchaSiteKey;

        if (!cancelled && typeof key === 'string' && key.trim()) {
          setCaptchaSiteKey(key.trim());
        }
      } catch {
        // Ignore: env fallback may be used.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  // Rescue when ACCOUNT_BLOCKED might be stale
  useEffect(() => {
    if (error !== 'ACCOUNT_BLOCKED') return;
    const key = '__one_media_cache_rescue_login__';
    if (sessionStorage.getItem(key) === '1') return;
    sessionStorage.setItem(key, '1');

    (async () => {
      try {
        clearAccessState();
        clearStoredTokens();

        if ('serviceWorker' in navigator) {
          const regs = await navigator.serviceWorker.getRegistrations();
          await Promise.all(regs.map((r) => r.unregister()));
        }
        if ('caches' in window) {
          const keys = await caches.keys();
          await Promise.all(keys.map((k) => caches.delete(k)));
        }
      } catch {
        // ignore
      } finally {
        window.location.replace('/login');
      }
    })();
  }, [error]);

  const currentEmail = useMemo(() => {
    return lastEmailAttempt || pendingEmail || '';
  }, [lastEmailAttempt, pendingEmail]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = window.setInterval(() => {
      setResendCooldown((s) => Math.max(0, s - 1));
    }, 1000);
    return () => window.clearInterval(t);
  }, [resendCooldown]);

  const handleResendVerification = async () => {
    if (!currentEmail) return;
    try {
      setResendInfo(null);
      setResendLoading(true);
      const response = await publicApiClient.post<ResendVerificationResponse>('/auth/resend-verification', {
        email: currentEmail,
      });

      const msg =
        typeof response.data?.message === 'string' && response.data.message.trim()
          ? response.data.message
          : 'Se a conta existir e o e-mail ainda não estiver verificado, enviamos uma nova confirmação.';

      setResendInfo(msg);

      const retry =
        typeof response.data?.retryAfterSeconds === 'number'
          ? response.data.retryAfterSeconds
          : 60;
      setResendCooldown(Math.max(1, Math.min(600, retry)));
    } catch (err) {
      const apiErr = getApiError(err, 'Não foi possível reenviar o e-mail. Tente novamente.');
      setResendInfo(apiErr.message);
      if (apiErr.retryAfterSeconds) {
        setResendCooldown(Math.max(1, Math.min(600, apiErr.retryAfterSeconds)));
      }
    } finally {
      setResendLoading(false);
    }
  };

  const handleLogin = async (credentials: LoginCredentials) => {
    try {
      setError(null);
      setResendInfo(null);
      setLastEmailAttempt(credentials.email);
      setEmailNotVerified(false);
      setIsLoading(true);
      await login(credentials);
    } catch (err) {
      const apiErr = getApiError(err, 'Erro ao fazer login');
      setError(appendRetryAfter(apiErr.message, apiErr.retryAfterSeconds));
      setEmailNotVerified(apiErr.code === 'EMAIL_NOT_VERIFIED');
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyTwoFactor = async (payload: TwoFactorPayload) => {
    try {
      setError(null);
      setResendInfo(null);
      setEmailNotVerified(false);
      setIsLoading(true);
      await verifyTwoFactor(payload);
    } catch (err) {
      const apiErr = getApiError(err, 'Erro ao verificar código');
      setError(appendRetryAfter(apiErr.message, apiErr.retryAfterSeconds));
      setEmailNotVerified(apiErr.code === 'EMAIL_NOT_VERIFIED');
    } finally {
      setIsLoading(false);
    }
  };

  const handleBackFrom2FA = () => {
    setError(null);
    cancelTwoFactor();
  };

  // Optional: allow /login?next=/somewhere to drive post-login routing for SSO.
  // Email/senha login still navigates to /app/ inside AuthContext for compatibility.
  const siteReturnUrl = useMemo(() => readInternalReturnUrl('/home'), []);

  const next = useMemo(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      const n = p.get('next');
      if (!n) return '/app/';
      if (!n.startsWith('/') || n.startsWith('//')) return '/app/';
      return n;
    } catch {
      return '/app/';
    }
  }, []);

  const socialBlock = !requiresTwoFactor && audience === 'owner' ? (
    <SocialAuthButtons next={next} disabled={isLoading} />
  ) : null;

  return (
    <div className="om-lg-page">
      <SiteSimpleHeader onBack={() => navigate(siteReturnUrl)} />

      {/* Main Content */}
      <main className="om-lg-main">
        <div className="om-lg-card">
          <aside className="om-lg-side" aria-label="Sobre a OneMedia">
            <div className="om-lg-side-txt">
              <p className="om-lg-eyebrow">OneMedia</p>
              <h1 className="om-lg-side-title">Sua mídia OOH e DOOH num lugar só.</h1>
              <p className="om-lg-side-sub">Inventário, propostas, campanhas, telas e financeiro, com o Guaxi ajudando no caminho.</p>
            </div>
            {socialBlock ? (
              <div className="om-lg-side-social">
                <p>Prefere entrar com o Google?</p>
                {socialBlock}
              </div>
            ) : null}
            <img src="/home/guaxi-acenando.webp" alt="" className="om-lg-guaxi" aria-hidden="true" />
          </aside>
          <div className="om-lg-form">
          {requiresTwoFactor ? (
            <TwoFactorStep
              email={pendingEmail || ''}
              onSubmit={handleVerifyTwoFactor}
              onBack={handleBackFrom2FA}
              isLoading={isLoading}
              error={error}
            />
          ) : (
            <>
            <div className="mb-6 grid grid-cols-2 gap-1 rounded-xl bg-gray-100 p-1" role="tablist" aria-label="Tipo de acesso">
              {([
                ['owner', 'Sou dono do negócio'],
                ['team', 'Sou da equipe'],
              ] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  role="tab"
                  aria-selected={audience === value}
                  onClick={() => chooseAudience(value)}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    audience === value ? 'bg-white text-blue-700 shadow-sm' : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <LoginForm
              audience={audience}
              onSubmit={handleLogin}
              isLoading={isLoading}
              error={error}
              captchaSiteKey={captchaSiteKey}
              errorAction={
                emailNotVerified && currentEmail ? (
                  <div className="space-y-2">
                    <button
                      type="button"
                      onClick={handleResendVerification}
                      disabled={resendLoading || resendCooldown > 0}
                      className="inline-flex w-full items-center justify-center rounded-lg bg-white px-4 py-2.5 text-sm font-medium text-blue-700 ring-1 ring-inset ring-blue-200 hover:bg-blue-50 disabled:opacity-60 disabled:cursor-not-allowed"
                    >
                      {resendLoading
                        ? 'Enviando...'
                        : resendCooldown > 0
                          ? `Reenviar em ${resendCooldown}s`
                          : 'Reenviar e-mail de confirmação'}
                    </button>
                    <p className="text-xs text-red-700/80">
                      Confirme o e-mail para liberar o acesso. Verifique também a caixa de spam.
                    </p>
                    {resendInfo ? (
                      <p className="text-xs text-gray-600">{resendInfo}</p>
                    ) : null}
                  </div>
                ) : null
              }
            />
            </>
          )}

          {socialBlock ? (
            <div className="om-lg-social-inline space-y-3 mt-6">
              <div className="flex items-center gap-3 text-xs text-gray-400">
                <span className="flex-1 h-px bg-gray-200" />
                <span>ou</span>
                <span className="flex-1 h-px bg-gray-200" />
              </div>
              {socialBlock}
            </div>
          ) : null}
          </div>
        </div>

        {/* Help Text */}
        <div className="om-lg-help text-center px-2">
          <p className="text-sm text-gray-600">
            Problemas para acessar?{' '}
            <button
              onClick={() => navigate(appendInternalReturnUrl('/contato', siteReturnUrl))}
              className="text-blue-600 hover:text-blue-700 hover:underline font-medium"
            >
              Entre em contato com o suporte
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
