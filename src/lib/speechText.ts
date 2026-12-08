// Junta o que já estava escrito com o que a pessoa ditou (sem espaço duplo).
export function joinDictation(base: string, spoken: string): string {
  const b = String(base ?? '');
  const s = String(spoken ?? '').replace(/\s+/g, ' ').trim();
  if (!s) return b;
  if (!b.trim()) return s.charAt(0).toUpperCase() + s.slice(1);
  return /\s$/.test(b) ? b + s : `${b} ${s}`;
}
