import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { readJpegGps } from '../src/lib/exifGps.ts';

const buf = (p) => { const b = readFileSync(new URL(p, import.meta.url)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

test('lê a localização gravada pela câmera (Brasília, sul e oeste negativos)', () => {
  const gps = readJpegGps(buf('./fixtures/foto-com-gps.jpg'));
  assert.ok(gps);
  assert.ok(Math.abs(gps.lat - -15.793889) < 1e-5, String(gps.lat));
  assert.ok(Math.abs(gps.lng - -47.882778) < 1e-5, String(gps.lng));
});

test('foto sem localização ou arquivo que não é JPEG devolve null', () => {
  assert.equal(readJpegGps(buf('./fixtures/foto-sem-gps.jpg')), null);
  assert.equal(readJpegGps(new Uint8Array([1, 2, 3, 4]).buffer), null);
  assert.equal(readJpegGps(new ArrayBuffer(0)), null);
});
