import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveProductionCosts, faceAreaM2 } from '../src/lib/productionCosts.ts';

test('valor fixo continua igual (padrão)', () => {
  const r = resolveProductionCosts({ lona: 800, adesivo: 0, vinil: null, montagem: 300 }, 9, 3);
  assert.deepEqual([r.lona, r.adesivo, r.vinil, r.montagem, r.areaM2, r.missingArea], [800, 0, 0, 300, null, false]);
});

test('por m²: lona/adesivo/vinil × área da face; montagem fixa', () => {
  const r = resolveProductionCosts({ lona: 25, vinil: 10.5, montagem: 300, perSquareMeter: true }, 9, 3);
  assert.equal(r.areaM2, 27);
  assert.equal(r.lona, 675);
  assert.equal(r.vinil, 283.5);
  assert.equal(r.montagem, 300);
  assert.equal(r.missingArea, false);
});

test('por m² sem medida da face: não cobra material e avisa', () => {
  const r = resolveProductionCosts({ lona: 25, montagem: 300, perSquareMeter: true }, null, 3);
  assert.equal(r.lona, 0);
  assert.equal(r.montagem, 300);
  assert.equal(r.missingArea, true);
  assert.equal(faceAreaM2('9', '3'), 27);
  assert.equal(faceAreaM2(0, 3), null);
});
