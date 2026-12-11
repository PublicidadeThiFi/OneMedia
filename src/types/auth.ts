/**
 * Types for authentication flow
 * Based on schema.prisma User model and Infra.pdf Auth module
 */

import { UserRoleType, UserStatus, TwoFactorType } from './index';

export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe: boolean;
  /** Cloudflare Turnstile token (Managed). */
  captchaToken?: string;
}

export interface TwoFactorPayload {
  email?: string;
  /** Código de 6 dígitos do aplicativo ou código de recuperação (XXXX-XXXX). */
  code: string;
  /** Desafio curto devolvido pelo login (senha ou Google) depois da senha certa. */
  challenge?: string;
}

export interface AuthUser {
  id: string;
  /** Can be null for new SSO users before completing onboarding. */
  companyId: string | null;
  name: string;
  email: string;
  /** Optional phone, may be null. */
  phone?: string | null;
  isSuperAdmin: boolean;
  /** Administração da OneMedia (dona da plataforma). isSuperAdmin é o dono do PRÓPRIO negócio. */
  isPlatformAdmin?: boolean;
  status: UserStatus;
  twoFactorEnabled: boolean;
  twoFactorType: TwoFactorType | null;
  roles?: UserRoleType[];
  /** Áreas restritas pelo administrador (só ver / sem acesso). */
  permissions?: Partial<Record<string, 'view' | 'none'>> | null;
  /** Dono da empresa (acesso total, não pode ser rebaixado). */
  isCompanyOwner?: boolean;
  /** Perfil exige 2FA e o prazo já passou: sem 2FA, o painel só libera a configuração. */
  twoFactorRequired?: boolean;
  /** Data a partir da qual a 2FA passa a ser obrigatória (só perfil Administrativo). */
  twoFactorRequiredFrom?: string | null;

  /**
   * True when the user has completed the required onboarding steps
   * (Plano -> Empresa -> Acesso).
   */
  onboardingCompleted?: boolean;
  /** Step index (1..3) when onboarding is pending. */
  onboardingStep?: number;
  /** Linked SSO providers returned by /auth/me (e.g. ['google','microsoft']). */
  providers?: Array<'google' | 'microsoft'>;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface LoginResult {
  user: AuthUser | null;
  tokens: AuthTokens | null;
  requiresTwoFactor: boolean;
}
