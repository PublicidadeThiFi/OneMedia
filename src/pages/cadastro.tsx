import { trackEvent } from '../lib/analytics';
import { useState, useEffect, useMemo } from 'react';
import { useNavigation } from '../contexts/NavigationContext';
import { SignupStepper } from '../components/signup/SignupStepper';
import { Step1Plan } from '../components/signup/Step1Plan';
import { Step2Company } from '../components/signup/Step2Company';
import { Step3User } from '../components/signup/Step3User';
import { SuccessScreen } from '../components/signup/SuccessScreen';
import { SiteSimpleHeader } from '../components/site/SiteSimpleHeader';
import {
  SignupPlanStep,
  SignupCompanyStep,
  SignupUserStep,
  SignupRequestDto,
  CompleteOAuthSignupRequestDto,
} from '../types/signup';
import { 
  onlyDigits, 
  isValidPhone, 
  isValidEmail,
  getEmailErrorMessage,
  normalizeEmailInput,
  validatePasswordRequirements 
} from '../lib/validators';

import apiClient, { publicApiClient } from '../lib/apiClient';
import { appendRetryAfter } from '../lib/retryAfter';
import { LEGAL_VERSION } from '../lib/legalTexts';
import { useAuth } from '../contexts/AuthContext';
import { SocialAuthButtons } from '../components/auth/SocialAuthButtons';
import { stripOAuthErrorParams } from '../lib/urlSecurity';
import { checkFounderInvite, forgetFounderInvite, readFounderInvite } from '../lib/founderInvite';

export default function Cadastro() {
  const navigate = useNavigation();
  const { user, isAuthenticated, authReady, refreshMe } = useAuth();
  const [currentStep, setCurrentStep] = useState(1);
  const [isSuccess, setIsSuccess] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const isOAuthOnboarding = useMemo(() => {
    return !!isAuthenticated && !!user && user.onboardingCompleted === false;
  }, [isAuthenticated, user]);

  // Captcha (Turnstile Managed)
  const [captchaSiteKey, setCaptchaSiteKey] = useState<string>(() => {
    return ((import.meta as any).env?.VITE_TURNSTILE_SITE_KEY as string | undefined) || '';
  });
  const [captchaToken, setCaptchaToken] = useState<string>('');
  const [captchaResetKey, setCaptchaResetKey] = useState(0);

  // Step data
  const [step1Data, setStep1Data] = useState<SignupPlanStep>({
    estimatedPoints: null,
    selectedPlanCode: null,
    selectedOfferCode: null,
    selectedBillingPeriod: 'MONTHLY',
    products: ['OOH'],
    selectedDoohPlanCode: null,
  });

  const [step2Data, setStep2Data] = useState<SignupCompanyStep>({
    fantasyName: '',
    legalName: '',
    cnpj: '',
    phone: '',
    website: '',
    city: '',
    state: '',
    country: 'Brasil',
    estimatedUsers: '',
    billingContactName: '',
    billingLegalName: '',
    billingEmail: '',
    billingPhone: '',
    billingDocument: '',
    billingPreferredMethod: 'CARTAO',
    billingAddressZipcode: '',
    billingAddressStreet: '',
    billingAddressNumber: '',
    billingAddressComplement: '',
    billingAddressDistrict: '',
    billingAddressCity: '',
    billingAddressState: '',
    billingAddressCountry: 'Brasil',
  });

  const [step3Data, setStep3Data] = useState<SignupUserStep>({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    acceptedTerms: false,
  });

  // Convite de fundador: link de uso único enviado pela OneMedia.
  const [founderInvite] = useState<string | null>(readFounderInvite);
  const [inviteStatus, setInviteStatus] = useState<'checking' | 'valid' | 'invalid' | 'error'>('checking');
  useEffect(() => {
    if (!founderInvite) return;
    let cancelled = false;
    checkFounderInvite(founderInvite)
      .then((valid) => {
        if (cancelled) return;
        setInviteStatus(valid ? 'valid' : 'invalid');
        if (!valid) forgetFounderInvite();
      })
      // Sem resposta agora: o convite segue junto e é conferido no envio do cadastro.
      .catch(() => !cancelled && setInviteStatus('error'));
    return () => {
      cancelled = true;
    };
  }, [founderInvite]);
  const inviteField = founderInvite && inviteStatus !== 'invalid' ? { founderInvite } : {};

  // Errors
  const [step1Error, setStep1Error] = useState<string | null>(null);
  const [step2Errors, setStep2Errors] = useState<Record<string, string>>({});
  const [step3Errors, setStep3Errors] = useState<Record<string, string>>({});

  // Handle pre-selected canonical Pricing Catalog V2 plan from query string.
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const planCode = String(urlParams.get('planCode') || '').trim().toUpperCase();
    const selectedBillingPeriod = urlParams.get('billingPeriod') === 'ANNUAL' ? 'ANNUAL' : 'MONTHLY';

    const products = String(urlParams.get('products') || '')
      .toUpperCase()
      .split(',')
      .filter((p): p is 'OOH' | 'DOOH' => p === 'OOH' || p === 'DOOH');
    const doohPlanCode = String(urlParams.get('doohPlanCode') || '').trim().toUpperCase();

    if (planCode || products.length > 0 || doohPlanCode) {
      setStep1Data((current) => ({
        ...current,
        ...(planCode ? { selectedPlanCode: planCode, selectedOfferCode: null } : {}),
        selectedBillingPeriod,
        products: products.length > 0 ? products : current.products,
        selectedDoohPlanCode: doohPlanCode || current.selectedDoohPlanCode,
      }));
    }
  }, []);

  // Optional: show social login error (if the flow redirects back here)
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

      setStep1Error(desc ? `${friendly}\n${desc}` : friendly);
      setCurrentStep(1);
      stripOAuthErrorParams('/cadastro');
    } catch {
      // ignore
    }
  }, []);

  // If user is already authenticated and onboarding is complete, go to app.
  useEffect(() => {
    if (!authReady) return;
    if (isAuthenticated && user?.onboardingCompleted !== false) {
      navigate('/app/');
    }
  }, [authReady, isAuthenticated, user, navigate]);

  // Prefill step 3 with SSO user data when onboarding is pending.
  useEffect(() => {
    if (!isOAuthOnboarding || !user) return;

    setStep3Data((prev) => ({
      ...prev,
      name: prev.name || user.name || '',
      email: user.email || prev.email,
      // keep phone empty if not provided
      phone: prev.phone || (user.phone ? onlyDigits(user.phone) : ''),
    }));
  }, [isOAuthOnboarding, user]);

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

  // Step 1 validation
  const validateStep1 = (): boolean => {
    const wantsOoh = step1Data.products.includes('OOH');
    const wantsDooh = step1Data.products.includes('DOOH');
    if (!wantsOoh && !wantsDooh) {
      setStep1Error('Escolha OOH, DOOH ou os dois para continuar');
      return false;
    }
    if (wantsOoh && (!step1Data.selectedPlanCode || !step1Data.selectedOfferCode)) {
      setStep1Error('Selecione um plano OOH para continuar');
      return false;
    }
    if (wantsDooh && !wantsOoh && !step1Data.selectedDoohPlanCode) {
      setStep1Error('Selecione um pacote DOOH para continuar');
      return false;
    }
    setStep1Error(null);
    return true;
  };

  // Step 2 validation
  const validateStep2 = (): boolean => {
    const errors: Record<string, string> = {};

    if (!step2Data.fantasyName.trim()) {
      errors.fantasyName = 'Nome fantasia é obrigatório';
    }

    const cnpjDigits = onlyDigits(step2Data.cnpj);
    if (!cnpjDigits) {
      errors.cnpj = 'CNPJ é obrigatório';
    } else if (cnpjDigits.length !== 14) {
      // We validate only the length here to reduce signup friction.
      // (Backend does not enforce check digits.)
      errors.cnpj = 'CNPJ deve ter 14 dígitos';
    }

    // Phone validation (optional field)
    if (step2Data.phone && !isValidPhone(step2Data.phone)) {
      errors.phone = 'Telefone deve ter 10 ou 11 dígitos (com DDD)';
    }

    if (!step2Data.billingContactName.trim()) {
      errors.billingContactName = 'Responsável financeiro é obrigatório';
    }

    if (!step2Data.billingLegalName.trim()) {
      errors.billingLegalName = 'Nome ou razão social para cobrança é obrigatório';
    }

    if (!step2Data.billingEmail.trim()) {
      errors.billingEmail = 'E-mail financeiro é obrigatório';
    } else if (!isValidEmail(step2Data.billingEmail)) {
      errors.billingEmail = getEmailErrorMessage(step2Data.billingEmail) ?? 'E-mail financeiro inválido';
    }

    if (!step2Data.billingDocument.trim()) {
      errors.billingDocument = 'CPF ou CNPJ financeiro é obrigatório';
    } else {
      const billingDocDigits = onlyDigits(step2Data.billingDocument);
      if (![11, 14].includes(billingDocDigits.length)) {
        errors.billingDocument = 'Informe um CPF (11 dígitos) ou CNPJ (14 dígitos) válido';
      }
    }

    if (step2Data.billingPhone && !isValidPhone(step2Data.billingPhone)) {
      errors.billingPhone = 'Telefone financeiro deve ter 10 ou 11 dígitos (com DDD)';
    }

    if (!step2Data.billingAddressZipcode.trim()) {
      errors.billingAddressZipcode = 'CEP de cobrança é obrigatório';
    } else if (onlyDigits(step2Data.billingAddressZipcode).length !== 8) {
      errors.billingAddressZipcode = 'CEP de cobrança deve ter 8 dígitos';
    }

    if (!step2Data.billingAddressStreet.trim()) {
      errors.billingAddressStreet = 'Rua de cobrança é obrigatória';
    }

    if (!step2Data.billingAddressNumber.trim()) {
      errors.billingAddressNumber = 'Número de cobrança é obrigatório';
    }

    if (!step2Data.billingAddressDistrict.trim()) {
      errors.billingAddressDistrict = 'Bairro de cobrança é obrigatório';
    }

    if (!step2Data.billingAddressCity.trim()) {
      errors.billingAddressCity = 'Cidade de cobrança é obrigatória';
    }

    if (!step2Data.billingAddressState.trim()) {
      errors.billingAddressState = 'Estado/UF de cobrança é obrigatório';
    }

    if (!step2Data.billingAddressCountry.trim()) {
      errors.billingAddressCountry = 'País de cobrança é obrigatório';
    }

    setStep2Errors(errors);
    return Object.keys(errors).length === 0;
  };

  // Step 3 validation
  const validateStep3 = (): boolean => {
    const errors: Record<string, string> = {};

    if (!step3Data.name.trim()) {
      errors.name = 'Nome completo é obrigatório';
    }

    if (!step3Data.email.trim()) {
      errors.email = 'E-mail é obrigatório';
    } else if (!isValidEmail(step3Data.email)) {
      errors.email = getEmailErrorMessage(step3Data.email) ?? 'E-mail inválido';
    }

    if (!step3Data.phone.trim()) {
      errors.phone = 'Telefone é obrigatório';
    } else if (!isValidPhone(step3Data.phone)) {
      errors.phone = 'Telefone deve ter 10 ou 11 dígitos (com DDD)';
    }

    // Password rules:
    // - email signup: required + strong
    // - OAuth signup: optional; if provided, must be strong and match
    const isOAuth = isOAuthOnboarding;
    if (!isOAuth) {
      if (!step3Data.password) {
        errors.password = 'Senha é obrigatória';
      } else {
        const passwordReqs = validatePasswordRequirements(step3Data.password);
        if (!passwordReqs.isValid) {
          const missing: string[] = [];
          if (!passwordReqs.minLength) missing.push('8 caracteres');
          if (!passwordReqs.hasUpperCase) missing.push('1 letra maiúscula');
          if (!passwordReqs.hasNumber) missing.push('1 número');
          if (!passwordReqs.hasSpecialChar) missing.push('1 caractere especial');
          errors.password = `A senha deve conter: ${missing.join(', ')}`;
        }
      }
      if (step3Data.password !== step3Data.confirmPassword) {
        errors.confirmPassword = 'As senhas não coincidem';
      }
    } else {
      if (step3Data.password) {
        const passwordReqs = validatePasswordRequirements(step3Data.password);
        if (!passwordReqs.isValid) {
          const missing: string[] = [];
          if (!passwordReqs.minLength) missing.push('8 caracteres');
          if (!passwordReqs.hasUpperCase) missing.push('1 letra maiúscula');
          if (!passwordReqs.hasNumber) missing.push('1 número');
          if (!passwordReqs.hasSpecialChar) missing.push('1 caractere especial');
          errors.password = `A senha deve conter: ${missing.join(', ')}`;
        }
        if (step3Data.password !== step3Data.confirmPassword) {
          errors.confirmPassword = 'As senhas não coincidem';
        }
      } else if (step3Data.confirmPassword) {
        errors.confirmPassword = 'Confirmação de senha deve ficar vazia se você não definiu uma senha.';
      }
    }

    if (!step3Data.acceptedTerms) {
      errors.acceptedTerms = 'Você deve aceitar os termos para continuar';
    }

    // Captcha only for email signup (OAuth uses provider + PKCE/state)
    if (!isOAuthOnboarding && captchaSiteKey && !captchaToken) {
      errors.captcha = 'Valide o captcha para continuar';
    }

    setStep3Errors(errors);
    return Object.keys(errors).length === 0;
  };

  // Handle step 1 next
  const handleStep1Next = () => {
    if (validateStep1()) {
      setCurrentStep(2);
    }
  };

  // Handle step 2 next
  const handleStep2Next = () => {
    if (validateStep2()) {
      setCurrentStep(3);
    }
  };

  // Handle final submit
  const handleSubmit = async () => {
    if (!validateStep3()) {
      return;
    }

    setIsLoading(true);

    try {
      // Safety: the new flow must carry the public V2 plan code selected from the catalog.
      const wantsOoh = step1Data.products.includes('OOH');
      // Só DOOH: o plano OOH fica guardado como Start inativo, para uma compra futura.
      const signupPlanCode = wantsOoh ? step1Data.selectedPlanCode : 'START';
      const productFields = {
        products: step1Data.products,
        ...(step1Data.products.includes('DOOH') && step1Data.selectedDoohPlanCode
          ? { doohPlanCode: step1Data.selectedDoohPlanCode }
          : {}),
      };
      if (!signupPlanCode) {
        setCurrentStep(1);
        setStep1Error('Selecione um plano para continuar');
        return;
      }

      const estimatedUsers = step2Data.estimatedUsers?.trim()
        ? Number(onlyDigits(step2Data.estimatedUsers))
        : undefined;

      if (isOAuthOnboarding) {
        const dto: CompleteOAuthSignupRequestDto = {
          planCode: signupPlanCode,
          ...productFields,
          companyName: step2Data.fantasyName,
          cnpj: step2Data.cnpj ? onlyDigits(step2Data.cnpj) : undefined,
          companyPhone: step2Data.phone ? onlyDigits(step2Data.phone) : undefined,
          site: step2Data.website || undefined,
          addressCity: step2Data.city || undefined,
          addressState: step2Data.state || undefined,
          addressCountry: step2Data.country || undefined,
          estimatedUsers:
            typeof estimatedUsers === 'number' && !Number.isNaN(estimatedUsers)
              ? estimatedUsers
              : undefined,
          billingContactName: step2Data.billingContactName.trim(),
          billingLegalName: step2Data.billingLegalName.trim(),
          billingEmail: normalizeEmailInput(step2Data.billingEmail),
          billingPhone: step2Data.billingPhone ? onlyDigits(step2Data.billingPhone) : undefined,
          billingDocument: onlyDigits(step2Data.billingDocument),
          billingPreferredMethod: step2Data.billingPreferredMethod,
          billingAddressZipcode: onlyDigits(step2Data.billingAddressZipcode),
          billingAddressStreet: step2Data.billingAddressStreet.trim(),
          billingAddressNumber: step2Data.billingAddressNumber.trim(),
          billingAddressComplement: step2Data.billingAddressComplement.trim() || undefined,
          billingAddressDistrict: step2Data.billingAddressDistrict.trim(),
          billingAddressCity: step2Data.billingAddressCity.trim(),
          billingAddressState: step2Data.billingAddressState.trim(),
          billingAddressCountry: step2Data.billingAddressCountry.trim(),

          adminName: step3Data.name,
          adminEmail: normalizeEmailInput(step3Data.email),
          adminPhone: step3Data.phone ? onlyDigits(step3Data.phone) : undefined,
          // Optional: only send when filled
          ...(step3Data.password
            ? {
                adminPassword: step3Data.password,
                adminPasswordConfirmation: step3Data.confirmPassword,
              }
            : {}),
          acceptTerms: !!step3Data.acceptedTerms,
          termsVersion: LEGAL_VERSION,
          ...inviteField,
        };

        await apiClient.post('/signup/oauth/complete', dto);
        trackEvent('sign_up');
        forgetFounderInvite();
        await refreshMe();

        // O teste grátis (Start) começa agora; o plano escolhido é pago só ao fim do teste, se a pessoa continuar.
        navigate('/app/');
      } else {
        const dto: SignupRequestDto = {
          planCode: signupPlanCode,
          ...productFields,
          companyName: step2Data.fantasyName,
          cnpj: step2Data.cnpj ? onlyDigits(step2Data.cnpj) : undefined,
          companyPhone: step2Data.phone ? onlyDigits(step2Data.phone) : undefined,
          site: step2Data.website || undefined,
          addressCity: step2Data.city || undefined,
          addressState: step2Data.state || undefined,
          addressCountry: step2Data.country || undefined,
          estimatedUsers:
            typeof estimatedUsers === 'number' && !Number.isNaN(estimatedUsers)
              ? estimatedUsers
              : undefined,
          billingContactName: step2Data.billingContactName.trim(),
          billingLegalName: step2Data.billingLegalName.trim(),
          billingEmail: normalizeEmailInput(step2Data.billingEmail),
          billingPhone: step2Data.billingPhone ? onlyDigits(step2Data.billingPhone) : undefined,
          billingDocument: onlyDigits(step2Data.billingDocument),
          billingPreferredMethod: step2Data.billingPreferredMethod,
          billingAddressZipcode: onlyDigits(step2Data.billingAddressZipcode),
          billingAddressStreet: step2Data.billingAddressStreet.trim(),
          billingAddressNumber: step2Data.billingAddressNumber.trim(),
          billingAddressComplement: step2Data.billingAddressComplement.trim() || undefined,
          billingAddressDistrict: step2Data.billingAddressDistrict.trim(),
          billingAddressCity: step2Data.billingAddressCity.trim(),
          billingAddressState: step2Data.billingAddressState.trim(),
          billingAddressCountry: step2Data.billingAddressCountry.trim(),

          adminName: step3Data.name,
          adminEmail: normalizeEmailInput(step3Data.email),
          adminPhone: step3Data.phone ? onlyDigits(step3Data.phone) : undefined,
          adminPassword: step3Data.password,
          adminPasswordConfirmation: step3Data.confirmPassword,

          acceptTerms: !!step3Data.acceptedTerms,
          termsVersion: LEGAL_VERSION,
          ...inviteField,

          captchaToken: captchaSiteKey ? captchaToken : undefined,
        };

        await publicApiClient.post('/signup', dto);
        // Sem pagamento agora: o teste grátis é do Start e o plano escolhido é sugerido ao fim do teste.
        trackEvent('sign_up');
        forgetFounderInvite();
        setIsSuccess(true);
      }
    } catch (err: any) {
      const apiMessage = err?.response?.data?.message;
      const retryAfterSeconds = typeof err?.response?.data?.retryAfterSeconds === 'number' ? err.response.data.retryAfterSeconds : undefined;
      const message = appendRetryAfter(
        Array.isArray(apiMessage)
          ? apiMessage.join('\n')
          : typeof apiMessage === 'string'
            ? apiMessage
            : 'Erro ao criar conta. Verifique os dados e tente novamente.',
        retryAfterSeconds,
      );

      setStep3Errors({ api: message });
      if (err?.response?.data?.code === 'FOUNDER_INVITE_INVALID') {
        // Quem enviar de novo se cadastra sem o desconto, como o aviso explica.
        forgetFounderInvite();
        setInviteStatus('invalid');
      }
      // O token do captcha vale uma vez: pede outro sozinho para a próxima tentativa.
      setCaptchaToken('');
      setCaptchaResetKey((k) => k + 1);
    } finally {
      setIsLoading(false);
    }
  };

  const stepTitles = ['Plano', 'Empresa', 'Acesso'];

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <SiteSimpleHeader onBack={() => navigate('/')} />

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-3 sm:px-6 lg:px-8 py-6 sm:py-12">
        {isSuccess ? (
          <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-5 sm:p-12">
            <SuccessScreen
              companyName={step2Data.fantasyName}
              userEmail={step3Data.email}
              selectedOfferCode={step1Data.selectedOfferCode}
            />
          </div>
        ) : (
          <>
            {founderInvite && inviteStatus === 'valid' && (
              <div role="status" className="mb-5 rounded-2xl border border-green-100 bg-green-50 px-4 py-3 text-sm text-green-900">
                <b>Convite de fundador.</b> Você testa 14 dias grátis. Se assinar depois, paga metade da mensalidade por 6
                meses ou, no plano anual, tem 40% de desconto no primeiro ano. O desconto entra sozinho na hora de pagar.
              </div>
            )}
            {founderInvite && inviteStatus === 'invalid' && (
              <div role="status" className="mb-5 rounded-2xl border border-gray-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                Este convite de fundador já foi usado ou venceu. Peça um novo a quem enviou. Se preferir, continue o cadastro
                normal, com 14 dias grátis e sem o desconto.
              </div>
            )}

            {/* Stepper */}
            <SignupStepper currentStep={currentStep} steps={stepTitles} />

            {/* Step Content */}
            <div className="bg-white rounded-3xl shadow-xl border border-gray-100 p-4 sm:p-10 mt-5 sm:mt-8">
              {currentStep === 1 && (
                <>
                  {!isAuthenticated ? (
                    <div className="mb-6">
                      <div className="rounded-2xl border border-gray-100 bg-gray-50 p-4">
                        <p className="text-sm text-gray-700 font-medium mb-3">Continuar com</p>
                        <SocialAuthButtons next="/cadastro" />
                        <div className="my-4 flex items-center gap-3">
                          <div className="h-px flex-1 bg-gray-200" />
                          <span className="text-xs text-gray-500">ou</span>
                          <div className="h-px flex-1 bg-gray-200" />
                        </div>
                        <p className="text-xs text-gray-500">Você também pode criar uma conta com e-mail e senha preenchendo os passos abaixo.</p>
                      </div>
                    </div>
                  ) : null}
                  <Step1Plan
                    data={step1Data}
                    onChange={setStep1Data}
                    onNext={handleStep1Next}
                    error={step1Error}
                  />
                </>
              )}

              {currentStep === 2 && (
                <Step2Company
                  data={step2Data}
                  onChange={setStep2Data}
                  onNext={handleStep2Next}
                  onBack={() => setCurrentStep(1)}
                  errors={step2Errors}
                />
              )}

              {currentStep === 3 && (
                <Step3User
                  data={step3Data}
                  onChange={setStep3Data}
                  onSubmit={handleSubmit}
                  onBack={() => setCurrentStep(2)}
                  errors={step3Errors}
                  isLoading={isLoading}
                  isOAuth={isOAuthOnboarding}
                  captchaSiteKey={isOAuthOnboarding ? '' : captchaSiteKey}
                  captchaToken={captchaToken}
                  onCaptchaToken={setCaptchaToken}
                  captchaResetKey={captchaResetKey}
                />
              )}
            </div>
          </>
        )}
      </main>
    </div>
  );
}