import test from 'node:test';
import assert from 'node:assert/strict';
import { piNetFactor, applyNet } from '../src/lib/piNet.ts';

test('comissão de 20% vira fator 0,8', () => {
  const f = piNetFactor({ grossTotal: 5000, agencyCommissionPercent: 20, netTotal: 4000 });
  assert.equal(f, 0.8);
  assert.equal(applyNet(3000, f), 2400);
  assert.equal(applyNet(2000, f), 1600);
});

test('sem percentual usa líquido/bruto; sem nada não desconta', () => {
  assert.equal(piNetFactor({ grossTotal: 1000, agencyCommissionPercent: null, netTotal: 850 }), 0.85);
  assert.equal(piNetFactor({ grossTotal: 1000, agencyCommissionPercent: null, netTotal: null }), null);
  assert.equal(piNetFactor({ grossTotal: 1000, agencyCommissionPercent: 0, netTotal: 1000 }), null);
  assert.equal(applyNet(1234.56, null), 1234.56);
  assert.equal(applyNet(null, 0.8), null);
  assert.equal(applyNet(333.33, 0.8), 266.66);
});
