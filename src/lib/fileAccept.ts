// Regras do atributo accept de <input type="file">, usadas no arrastar e soltar.

export function fileMatchesAccept(file: { name: string; type: string }, accept: string | null | undefined): boolean {
  const rules = String(accept ?? '')
    .split(',')
    .map((r) => r.trim().toLowerCase())
    .filter(Boolean);
  if (!rules.length) return true;
  const name = file.name.toLowerCase();
  const type = (file.type || '').toLowerCase();
  return rules.some((rule) => {
    if (rule.startsWith('.')) return name.endsWith(rule);
    if (rule.endsWith('/*')) return type.startsWith(rule.slice(0, -1));
    return type === rule;
  });
}

export function pickDroppedFiles<T extends { name: string; type: string }>(
  files: T[],
  accept: string | null | undefined,
  multiple: boolean,
): { accepted: T[]; rejected: T[] } {
  const accepted = files.filter((f) => fileMatchesAccept(f, accept));
  const rejected = files.filter((f) => !fileMatchesAccept(f, accept));
  return { accepted: multiple ? accepted : accepted.slice(0, 1), rejected };
}
