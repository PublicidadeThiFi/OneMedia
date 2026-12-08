// Lê a localização (GPS) gravada pela câmera em fotos JPEG (EXIF), sem biblioteca externa.
// Usado para criar um ponto a partir da foto tirada no local.

export type GpsPoint = { lat: number; lng: number };

function readExifFromTiff(view: DataView, tiffStart: number): GpsPoint | null {
  if (tiffStart + 8 > view.byteLength) return null;
  const order = view.getUint16(tiffStart);
  const little = order === 0x4949;
  if (!little && order !== 0x4d4d) return null;
  const u16 = (o: number) => view.getUint16(o, little);
  const u32 = (o: number) => view.getUint32(o, little);
  if (u16(tiffStart + 2) !== 42) return null;

  const ifd0 = tiffStart + u32(tiffStart + 4);
  const findTag = (ifd: number, tag: number): number | null => {
    if (ifd + 2 > view.byteLength) return null;
    const count = u16(ifd);
    for (let i = 0; i < count; i++) {
      const entry = ifd + 2 + i * 12;
      if (entry + 12 > view.byteLength) return null;
      if (u16(entry) === tag) return entry;
    }
    return null;
  };

  const gpsEntry = findTag(ifd0, 0x8825);
  if (gpsEntry == null) return null;
  const gpsIfd = tiffStart + u32(gpsEntry + 8);

  const rational3 = (entry: number | null): number | null => {
    if (entry == null) return null;
    const type = u16(entry + 2);
    const count = u32(entry + 4);
    if (type !== 5 || count < 3) return null; // RATIONAL
    const at = tiffStart + u32(entry + 8);
    if (at + 24 > view.byteLength) return null;
    const parts: number[] = [];
    for (let i = 0; i < 3; i++) {
      const num = u32(at + i * 8);
      const den = u32(at + i * 8 + 4);
      parts.push(den === 0 ? 0 : num / den);
    }
    return parts[0] + parts[1] / 60 + parts[2] / 3600;
  };
  const ref = (entry: number | null): string => {
    if (entry == null) return '';
    return String.fromCharCode(view.getUint8(entry + 8));
  };

  const lat = rational3(findTag(gpsIfd, 0x0002));
  const lng = rational3(findTag(gpsIfd, 0x0004));
  if (lat == null || lng == null) return null;
  const sLat = ref(findTag(gpsIfd, 0x0001)) === 'S' ? -lat : lat;
  const sLng = ref(findTag(gpsIfd, 0x0003)) === 'W' ? -lng : lng;
  if (!Number.isFinite(sLat) || !Number.isFinite(sLng)) return null;
  if (Math.abs(sLat) > 90 || Math.abs(sLng) > 180) return null;
  if (sLat === 0 && sLng === 0) return null;
  return { lat: Math.round(sLat * 1e6) / 1e6, lng: Math.round(sLng * 1e6) / 1e6 };
}

/** GPS de um JPEG (bytes). null quando a foto não tem localização. */
export function readJpegGps(buffer: ArrayBuffer): GpsPoint | null {
  try {
    const view = new DataView(buffer);
    if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null;
    let offset = 2;
    while (offset + 4 <= view.byteLength) {
      const marker = view.getUint16(offset);
      if ((marker & 0xff00) !== 0xff00) return null;
      const size = view.getUint16(offset + 2);
      if (marker === 0xffe1 && offset + 10 <= view.byteLength) {
        // "Exif\0\0"
        if (view.getUint32(offset + 4) === 0x45786966 && view.getUint16(offset + 8) === 0) {
          const found = readExifFromTiff(view, offset + 10);
          if (found) return found;
        }
      }
      if (marker === 0xffda) return null; // começou a imagem
      offset += 2 + size;
    }
    return null;
  } catch {
    return null;
  }
}

/** Procura a localização na primeira foto (JPEG) que tiver GPS. */
export async function readGpsFromFiles(files: File[]): Promise<GpsPoint | null> {
  for (const file of files) {
    const name = file.name.toLowerCase();
    const isJpeg = file.type === 'image/jpeg' || name.endsWith('.jpg') || name.endsWith('.jpeg');
    if (!isJpeg) continue;
    // O EXIF fica no começo do arquivo.
    const head = await file.slice(0, 256 * 1024).arrayBuffer();
    const gps = readJpegGps(head);
    if (gps) return gps;
  }
  return null;
}
