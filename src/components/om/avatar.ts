const COLORS = ['#2563eb', '#ea580c', '#16a34a', '#7c3aed', '#dc2626', '#0891b2', '#ca8a04', '#db2777'];

/** Iniciais de um nome ("Mega Eletro" → "ME"). */
export function initialsOf(name?: string | null): string {
  const parts = String(name ?? '')
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  const first = parts[0][0] ?? '';
  const second = parts.length > 1 ? parts[1][0] ?? '' : parts[0][1] ?? '';
  return (first + second).toUpperCase();
}

/** Cor fixa por nome, para o mesmo cliente ter sempre a mesma cor. */
export function avatarColor(name?: string | null): string {
  const s = String(name ?? '');
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return COLORS[h % COLORS.length];
}
