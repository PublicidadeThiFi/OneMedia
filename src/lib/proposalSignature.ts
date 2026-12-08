/** Onda 4: assinatura eletrônica simples da proposta. */

export type ProposalSignature = {
  signerName: string;
  signerDocument: string;
  signerEmail: string | null;
  signedAt: string;
  contentHash: string;
  verificationCode: string;
  verifyUrl: string;
};

export type SignatureVerification = {
  valid: boolean;
  verificationCode: string;
  signedAt: string;
  signerName: string;
  company: string | null;
  title: string | null;
  totalAmount: string | null;
  items: number;
  contentHash: string;
};

export const SIGNATURE_TERMS_SHORT =
  'Li a proposta e concordo em assiná-la eletronicamente (assinatura eletrônica simples, Lei 14.063/2020).';

export function onlyDigits(value: unknown): string {
  return String(value ?? '').replace(/\D/g, '');
}

export function isValidCpf(raw: unknown): boolean {
  const d = onlyDigits(raw);
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const calc = (len: number) => {
    let sum = 0;
    for (let i = 0; i < len; i += 1) sum += Number(d[i]) * (len + 1 - i);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

export function isValidCnpj(raw: unknown): boolean {
  const d = onlyDigits(raw);
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const calc = (len: number) => {
    const w = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < len; i += 1) sum += Number(d[i]) * w[i];
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
}

export function isValidDocument(raw: unknown): boolean {
  const d = onlyDigits(raw);
  return d.length === 11 ? isValidCpf(d) : d.length === 14 ? isValidCnpj(d) : false;
}

/** Máscara enquanto digita: até 11 dígitos = CPF, depois CNPJ. */
export function formatDocument(raw: unknown): string {
  const d = onlyDigits(raw).slice(0, 14);
  if (d.length <= 11) {
    return d
      .replace(/^(\d{3})(\d)/, '$1.$2')
      .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
      .replace(/\.(\d{3})(\d{1,2})$/, '.$1-$2');
  }
  return d
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d{1,2})$/, '$1-$2');
}

export type SignForm = { name: string; document: string; accept: boolean };

/** Mensagem do que falta para assinar, ou null se está tudo certo. */
export function signFormProblem(form: SignForm): string | null {
  const name = form.name.trim().replace(/\s+/g, ' ');
  if (name.length < 5 || !name.includes(' ')) return 'Informe seu nome completo.';
  if (!isValidDocument(form.document)) return 'Informe um CPF ou CNPJ válido.';
  if (!form.accept) return 'Marque que leu e concorda com a proposta.';
  return null;
}

export function formatSignedAt(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', dateStyle: 'short', timeStyle: 'short' });
}

export function normalizeVerificationCode(raw: unknown): string {
  const s = String(raw ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return s.length === 10 ? `${s.slice(0, 5)}-${s.slice(5)}` : s;
}
