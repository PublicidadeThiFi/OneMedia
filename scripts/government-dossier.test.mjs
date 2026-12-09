import test from 'node:test';
import assert from 'node:assert/strict';
import { checklist, docStatusLabel, docStatusTone, sortPoints } from '../src/lib/governmentDossier.ts';

const doc = (status) => ({ status, fileName: null, expiresAt: null });
const point = (name, problems) => ({ id: name, name, mediaType: 'Mídia exterior', assetType: 'Face', city: '', state: '', contract: doc('VALID'), license: doc('MISSING'), problems });

test('rótulos e cores da situação do documento', () => {
  assert.equal(docStatusLabel('EXPIRING'), 'Vence em breve');
  assert.equal(docStatusLabel('MISSING'), 'Falta');
  assert.equal(docStatusTone('VALID'), 'text-green-700');
  assert.equal(docStatusTone('EXPIRED'), 'text-red-600');
});

test('checklist conta os pontos que atendem cada item', () => {
  const items = checklist({ summary: { points: 3, ready: 1, withCoordinates: 2, withPrice: 3, withContract: 1, withLicense: 0, expiring: 0 } });
  assert.deepEqual(items.map((i) => [i.done, i.total]), [[3, 3], [2, 3], [1, 3], [0, 3]]);
});

test('pendentes primeiro', () => {
  const sorted = sortPoints([point('B', []), point('C', ['x']), point('A', [])]);
  assert.deepEqual(sorted.map((p) => p.name), ['C', 'A', 'B']);
});
