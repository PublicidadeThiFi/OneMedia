const FALSY_VALUES = new Set(['0', 'false', 'no', 'off']);

/**
 * Cadastro empresarial ABERTO por padrão (11/12/2026: lista de espera removida).
 * Para fechar numa emergência: VITE_ENTERPRISE_SIGNUP_ENABLED=false no build.
 */
export function isEnterpriseSignupEnabled(): boolean {
  return !FALSY_VALUES.has(
    String(import.meta.env.VITE_ENTERPRISE_SIGNUP_ENABLED || '')
      .trim()
      .toLowerCase(),
  );
}

export const ENTERPRISE_SIGNUP_WAITLIST_ORIGIN = 'enterprise-signup:closed';
