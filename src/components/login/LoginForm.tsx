import { useState } from 'react';
import { Eye, EyeOff, Mail, Lock } from 'lucide-react';
import { useNavigation } from '../../contexts/NavigationContext';
import { LoginCredentials } from '../../types/auth';
import { TurnstileWidget } from '../turnstile/TurnstileWidget';
import { getEmailErrorMessage, normalizeEmailInput, PASSWORD_MAX_LENGTH } from '../../lib/validators';

type LoginFormProps = {
  onSubmit: (credentials: LoginCredentials) => Promise<void>;
  isLoading: boolean;
  error: string | null;
  errorAction?: React.ReactNode;
  captchaSiteKey?: string;
  /** "team" = quem entra por convite: sem convite para criar conta. */
  audience?: 'owner' | 'team';
};

export function LoginForm({ onSubmit, isLoading, error, errorAction, captchaSiteKey, audience = 'owner' }: LoginFormProps) {
  const navigate = useNavigation();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [captchaToken, setCaptchaToken] = useState<string>('');
  const [captchaResetKey, setCaptchaResetKey] = useState(0);

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};

    const normalizedEmail = normalizeEmailInput(email);
    if (!normalizedEmail) {
      newErrors.email = 'E-mail é obrigatório';
    } else {
      const emailError = getEmailErrorMessage(normalizedEmail);
      if (emailError) newErrors.email = emailError;
    }

    if (!password) {
      newErrors.password = 'Senha é obrigatória';
    }

    if (captchaSiteKey && !captchaToken) {
      newErrors.captcha = 'Valide o captcha para continuar';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    try {
      await onSubmit({ email: normalizeEmailInput(email), password, rememberMe, captchaToken: captchaSiteKey ? captchaToken : undefined });
    } finally {
      // O token do captcha só vale uma vez: se o login falhar, pede outro sozinho.
      if (captchaSiteKey) {
        setCaptchaToken('');
        setCaptchaResetKey((k) => k + 1);
      }
    }
  };

  const handleForgotPassword = () => {
    // Navega para o fluxo de recuperação de senha
    navigate('/forgot-password');
  };

  return (
    <form onSubmit={handleSubmit} className="om-lg-fields space-y-6">
      <div className="om-lg-head text-center mb-6">
        <h2 className="text-2xl font-semibold text-gray-900 mb-2">Bem-vindo de volta</h2>
        <p className="text-sm sm:text-base text-gray-600">
          {audience === 'team'
            ? 'Entre com o e-mail e a senha que você criou ao aceitar o convite.'
            : 'Entre com suas credenciais para acessar o sistema'}
        </p>
      </div>

      {/* Global Error */}
      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded-xl">
          <p className="text-sm text-red-700">{error}</p>
          {errorAction ? <div className="mt-3">{errorAction}</div> : null}
        </div>
      )}

      {/* Email Field */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          E-mail corporativo <span className="text-red-600">*</span>
        </label>
        <div className="relative">
          <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(normalizeEmailInput(e.target.value))}
            placeholder="seu.email@empresa.com.br"
            className={`w-full pl-12 pr-4 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all ${
              errors.email ? 'border-red-300 bg-red-50' : 'border-gray-200 bg-gray-50'
            }`}
            disabled={isLoading}
            maxLength={254}
          />
        </div>
        {errors.email && (
          <p className="mt-2 text-sm text-red-600">{errors.email}</p>
        )}
      </div>

      {/* Password Field */}
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Senha <span className="text-red-600">*</span>
        </label>
        <div className="relative">
          <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
          <input
            type={showPassword ? 'text' : 'password'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            maxLength={PASSWORD_MAX_LENGTH}
            className={`w-full pl-12 pr-12 py-3 border rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-transparent transition-all ${
              errors.password ? 'border-red-300 bg-red-50' : 'border-gray-200 bg-gray-50'
            }`}
            disabled={isLoading}
          />
          <button
            type="button"
            onClick={() => setShowPassword(!showPassword)}
            className="absolute right-4 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 transition-colors"
            disabled={isLoading}
          >
            {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
          </button>
        </div>
        {errors.password && (
          <p className="mt-2 text-sm text-red-600">{errors.password}</p>
        )}
      </div>

      {/* Remember Me & Forgot Password */}
      <div className="flex items-center justify-between">
        <label className="flex items-center gap-2 cursor-pointer">
          <input
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="w-4 h-4 text-blue-600 border-gray-300 rounded focus:ring-blue-600"
            disabled={isLoading}
          />
          <span className="text-sm text-gray-700">Lembrar de mim neste dispositivo</span>
        </label>

        <button
          type="button"
          onClick={handleForgotPassword}
          className="text-sm text-blue-600 hover:text-blue-700 hover:underline font-medium"
          disabled={isLoading}
        >
          Esqueci minha senha
        </button>
      </div>

      {/* Submit Button */}
      {captchaSiteKey ? (
        <div className="om-lg-captcha">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Confirme que você não é um robô <span className="text-red-600">*</span>
          </label>
          <TurnstileWidget
            siteKey={captchaSiteKey}
            resetKey={captchaResetKey}
            onToken={(t) => {
              setCaptchaToken(t);
              setErrors((prev) => {
                if (!prev.captcha) return prev;
                const next = { ...prev };
                delete next.captcha;
                return next;
              });
            }}
            className="rounded-xl border border-gray-200 bg-gray-50 p-3"
          />
          {errors.captcha ? <p className="mt-2 text-sm text-red-600">{errors.captcha}</p> : null}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={isLoading || (captchaSiteKey ? !captchaToken : false)}
        className="w-full bg-gradient-to-r from-blue-600 to-blue-700 text-white px-8 py-3.5 rounded-xl hover:from-blue-700 hover:to-blue-800 transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-lg shadow-blue-500/30 font-medium"
      >
        {isLoading ? (
          <>
            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            Entrando...
          </>
        ) : (
          'Entrar'
        )}
      </button>

      {/* Sign Up Link */}
      {audience === 'team' ? (
        <p className="text-center text-sm text-gray-600 pt-2">
          Ainda não tem acesso? Peça ao administrador da sua empresa um convite: ele chega por e-mail.
        </p>
      ) : (
      <p className="text-center text-sm text-gray-600 pt-2">
        Ainda não tem conta?{' '}
        <button
          type="button"
          onClick={() => navigate('/cadastro')}
          className="text-blue-600 hover:text-blue-700 hover:underline font-medium"
          disabled={isLoading}
        >
          Começar teste grátis
        </button>
      </p>
      )}
    </form>
  );
}