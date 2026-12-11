import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Eye, EyeOff, LoaderCircle, Users } from 'lucide-react';
import { toast } from 'sonner';
import { useNavigation } from '../contexts/NavigationContext';
import { useAuth } from '../contexts/AuthContext';
import { publicApiClient } from '../lib/apiClient';
import { getApiError } from '../lib/getApiError';
import { getPasswordErrorMessage, PASSWORD_MAX_LENGTH } from '../lib/validators';
import { stripTokenParam } from '../lib/urlSecurity';
import { appendRetryAfter } from '../lib/retryAfter';
import imgOnemediaLogo from 'figma:asset/4e6db870c03dccede5d3c65f6e7438ecda23a8e5.png';

type Preview = { companyName: string; email: string; name: string; expiresAt: string };
type State = 'checking' | 'valid' | 'invalid' | 'error';

/** Aceite de convite de usuário: completa o cadastro, cria a senha e entra. */
export default function Convite() {
  const navigate = useNavigation();
  const { completeOAuthLogin } = useAuth();
  const token = useMemo(() => {
    try {
      return new URLSearchParams(window.location.search).get('token') ?? '';
    } catch {
      return '';
    }
  }, []);
  const [state, setState] = useState<State>(token ? 'checking' : 'invalid');
  const [message, setMessage] = useState(token ? '' : 'Link de convite inválido.');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (window.location.search) stripTokenParam('/convite');
    if (!token) return;
    let cancelled = false;
    void publicApiClient
      .post<Preview>('/auth/invites/preview', { token })
      .then(({ data }) => {
        if (cancelled) return;
        setPreview(data);
        setName(data.name || '');
        setState('valid');
      })
      .catch((error) => {
        if (cancelled) return;
        const apiError = getApiError(error, 'Não foi possível verificar o convite agora.');
        setMessage(apiError.message);
        setState(apiError.status === 400 ? 'invalid' : 'error');
      });
    return () => {
      cancelled = true;
    };
  }, [token, attempt]);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy || state !== 'valid') return;
    if (!name.trim()) return toast.error('Informe seu nome.');
    const passwordError = getPasswordErrorMessage(password);
    if (passwordError) return toast.error(passwordError);
    if (password !== confirm) return toast.error('As senhas não conferem.');
    setBusy(true);
    try {
      const { data } = await publicApiClient.post<{ tokens: { accessToken: string; refreshToken: string } }>(
        '/auth/invites/accept',
        { token, name: name.trim(), phone: phone.trim(), password },
      );
      await completeOAuthLogin(data.tokens);
      toast.success('Tudo pronto! Bem-vindo(a) à equipe.');
      navigate('/app/');
    } catch (error) {
      const apiError = getApiError(error, 'Não foi possível aceitar o convite.');
      if (apiError.code === 'INVITE_INVALID' || apiError.code === 'INVITE_EXPIRED') {
        setMessage(apiError.message);
        setState('invalid');
      }
      toast.error(appendRetryAfter(apiError.message, apiError.retryAfterSeconds));
    } finally {
      setBusy(false);
    }
  };

  const input =
    'w-full rounded-xl border border-gray-200 bg-white px-4 py-3 text-gray-900 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100';

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <header className="bg-white/95 backdrop-blur-sm border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-4 py-3 sm:px-6 sm:py-4 flex items-center justify-between">
          <button type="button" onClick={() => navigate('/home')} className="flex items-center gap-3" aria-label="Página inicial">
            <img src={imgOnemediaLogo} alt="OneMedia" className="h-9 sm:h-12" />
          </button>
          <button type="button" onClick={() => navigate('/login')} className="text-sm sm:text-base text-gray-700 hover:text-blue-600">
            Já tenho acesso
          </button>
        </div>
      </header>
      <main className="max-w-md mx-auto px-4 py-8 sm:py-16">
        <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-5 sm:p-10">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-50 p-2 text-blue-600"><Users className="h-5 w-5" /></div>
            <h1 className="text-2xl font-semibold text-gray-900">Convite para a equipe</h1>
          </div>

          {state === 'checking' && (
            <div className="mt-6 flex items-center gap-3 rounded-xl border border-blue-100 bg-blue-50 p-4 text-sm text-blue-800" role="status">
              <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" /> Verificando o convite…
            </div>
          )}

          {state === 'error' && (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800" role="alert">{message}</div>
              <button type="button" onClick={() => { setState('checking'); setAttempt((v) => v + 1); }} className="w-full rounded-xl border border-blue-200 bg-white px-4 py-3 text-sm font-semibold text-blue-700 hover:bg-blue-50">
                Tentar de novo
              </button>
            </div>
          )}

          {state === 'invalid' && (
            <div className="mt-6 space-y-4">
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700" role="alert">{message}</div>
              <p className="text-sm text-gray-600">Peça ao administrador da sua empresa para reenviar o convite.</p>
            </div>
          )}

          {state === 'valid' && preview && (
            <>
              <p className="mt-3 text-sm text-gray-600">
                Você foi convidado(a) para a equipe da <strong>{preview.companyName}</strong>. Complete seus dados e crie
                sua senha para entrar.
              </p>
              <form onSubmit={onSubmit} className="mt-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700">E-mail</label>
                  <input className={`${input} mt-1 bg-gray-50 text-gray-500`} value={preview.email} readOnly />
                </div>
                <div>
                  <label htmlFor="invite-name" className="block text-sm font-medium text-gray-700">Seu nome</label>
                  <input id="invite-name" className={`${input} mt-1`} value={name} maxLength={120} onChange={(e) => setName(e.target.value)} autoComplete="name" required />
                </div>
                <div>
                  <label htmlFor="invite-phone" className="block text-sm font-medium text-gray-700">Celular (opcional)</label>
                  <input id="invite-phone" className={`${input} mt-1`} value={phone} maxLength={20} inputMode="tel" onChange={(e) => setPhone(e.target.value)} autoComplete="tel" placeholder="(61) 90000-0000" />
                </div>
                <div>
                  <label htmlFor="invite-password" className="block text-sm font-medium text-gray-700">Crie sua senha</label>
                  <div className="relative mt-1">
                    <input id="invite-password" type={show ? 'text' : 'password'} className={`${input} pr-12`} value={password} maxLength={PASSWORD_MAX_LENGTH} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
                    <button type="button" onClick={() => setShow((v) => !v)} className="absolute inset-y-0 right-0 grid w-12 place-items-center text-gray-500 hover:text-blue-600" aria-label={show ? 'Ocultar senha' : 'Mostrar senha'}>
                      {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                    </button>
                  </div>
                  <p className="mt-1 text-xs text-gray-500">Mínimo de 8 caracteres, com maiúscula, número e símbolo.</p>
                </div>
                <div>
                  <label htmlFor="invite-confirm" className="block text-sm font-medium text-gray-700">Confirme a senha</label>
                  <input id="invite-confirm" type={show ? 'text' : 'password'} className={`${input} mt-1`} value={confirm} maxLength={PASSWORD_MAX_LENGTH} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" required />
                </div>
                <button type="submit" disabled={busy} className="w-full rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
                  {busy ? 'Criando seu acesso…' : 'Aceitar convite e entrar'}
                </button>
              </form>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
