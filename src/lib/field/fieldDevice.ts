// Onda 3: recursos do celular para o app de campo (GPS, foto, conta).

/** GPS do aparelho (funciona sem internet). Null se negado ou demorar. */
export function currentPosition(timeoutMs = 12_000): Promise<{ lat: number; lng: number; accuracy: number } | null> {
  if (typeof navigator === 'undefined' || !navigator.geolocation) return Promise.resolve(null);
  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (p) =>
        resolve({
          lat: Number(p.coords.latitude.toFixed(6)),
          lng: Number(p.coords.longitude.toFixed(6)),
          accuracy: Math.round(p.coords.accuracy || 0),
        }),
      () => resolve(null),
      { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60_000 },
    );
  });
}

/**
 * Reduz a foto (lado maior 2048 px, JPEG) para caber no celular e subir com sinal fraco.
 * Se o navegador não conseguir, guarda a original.
 */
export async function compressPhoto(file: File, maxSide = 2048, quality = 0.82): Promise<Blob> {
  try {
    if (typeof createImageBitmap !== 'function') return file;
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, w, h);
    bitmap.close?.();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) return file;
    return blob.size < file.size || file.type !== 'image/jpeg' ? blob : file;
  } catch {
    return file;
  }
}

/** Empresa/usuário do token salvo, para não misturar ordens de contas diferentes no aparelho. */
export function ownerKeyFromToken(token: string | null): string {
  try {
    if (!token) return 'default';
    const part = token.split('.')[1];
    if (!part) return 'default';
    const json = JSON.parse(atob(part.replace(/-/g, '+').replace(/_/g, '/')));
    const company = json.companyId ?? json.company_id ?? '';
    const user = json.sub ?? json.userId ?? json.id ?? '';
    return company || user ? `${company}:${user}` : 'default';
  } catch {
    return 'default';
  }
}
