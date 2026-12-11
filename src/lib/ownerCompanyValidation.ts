/** Mesmas regras do backend para empresa proprietária (CPF/CNPJ e telefone). */

const onlyDigits = (v: unknown) => String(v ?? '').replace(/\D/g, '');
const allSame = (d: string) => /^(\d)\1+$/.test(d);

export function isValidCpf(raw: unknown): boolean {
  const d = onlyDigits(raw);
  if (d.length !== 11 || allSame(d)) return false;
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
  if (d.length !== 14 || allSame(d)) return false;
  const calc = (len: number) => {
    const w = len === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
    let sum = 0;
    for (let i = 0; i < len; i += 1) sum += Number(d[i]) * w[i];
    const r = sum % 11;
    return r < 2 ? 0 : 11 - r;
  };
  return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
}

const DDD = new Set([
  11, 12, 13, 14, 15, 16, 17, 18, 19, 21, 22, 24, 27, 28, 31, 32, 33, 34, 35, 37, 38, 41, 42, 43, 44, 45, 46, 47, 48, 49, 51,
  53, 54, 55, 61, 62, 63, 64, 65, 66, 67, 68, 69, 71, 73, 74, 75, 77, 79, 81, 82, 83, 84, 85, 86, 87, 88, 89, 91, 92, 93, 94,
  95, 96, 97, 98, 99,
]);

export function isValidBrPhone(raw: unknown): boolean {
  let d = onlyDigits(raw);
  if (d.length === 12 || d.length === 13) {
    if (!d.startsWith('55')) return false;
    d = d.slice(2);
  }
  if (d.length !== 10 && d.length !== 11) return false;
  if (!DDD.has(Number(d.slice(0, 2)))) return false;
  const local = d.slice(2);
  if (allSame(local)) return false;
  return d.length === 11 ? local.startsWith('9') : /^[2-5]/.test(local);
}

export type OwnerFormErrors = Partial<Record<'name' | 'document' | 'phone' | 'email', string>>;

export function validateOwnerForm(
  f: { name: string; document: string; phone: string; email: string },
  opts: { requireDocument: boolean },
): OwnerFormErrors {
  const e: OwnerFormErrors = {};
  const letters = (f.name.match(/\p{L}/gu) || []).length;
  if (f.name.trim().length < 3 || letters < 3) e.name = 'Informe o nome da empresa (pelo menos 3 letras).';
  const doc = onlyDigits(f.document);
  if (!doc) {
    if (opts.requireDocument) e.document = 'Informe o CPF ou CNPJ.';
  } else if (doc.length === 11 ? !isValidCpf(doc) : doc.length === 14 ? !isValidCnpj(doc) : true) {
    e.document = 'CPF ou CNPJ inválido. Confira os números.';
  }
  if (f.phone.trim() && !isValidBrPhone(f.phone)) e.phone = 'Telefone inválido. Use DDD + número, ex.: (61) 99999-1234.';
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(f.email.trim())) e.email = 'E-mail inválido.';
  return e;
}

/** 11222333000181 → 11.222.333/0001-81 · 12345678909 → 123.456.789-09 */
export function formatDocument(raw: unknown): string {
  const d = onlyDigits(raw);
  if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5');
  if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
  return String(raw ?? '');
}
