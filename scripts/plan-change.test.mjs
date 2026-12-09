import test from 'node:test';
import assert from 'node:assert/strict';
import { cycleTotal, modeLabel, normalizeAddons, sameAddons } from '../src/lib/planChangeMath.ts';

const pro = {
  code: 'PRO_TEST_MONTHLY',
  billingPeriod: 'MONTHLY',
  billingCycleMonths: 1,
  amount: 20,
  monthsCharged: 1,
  addonPrices: { MEDIA_P: 10, MEDIA_M: 20, MEDIA_G: 30, MEDIA_GG: 40 },
};

test('adicionais: inteiros de 0 a 20', () => {
  assert.deepEqual(normalizeAddons({ MEDIA_P: 2.7, MEDIA_M: -1, MEDIA_G: 'x', MEDIA_GG: 99 }), {
    MEDIA_P: 2,
    MEDIA_M: 0,
    MEDIA_G: 0,
    MEDIA_GG: 20,
  });
  assert.deepEqual(normalizeAddons(null), { MEDIA_P: 0, MEDIA_M: 0, MEDIA_G: 0, MEDIA_GG: 0 });
  assert.equal(sameAddons(normalizeAddons({ MEDIA_P: 1 }), normalizeAddons({ MEDIA_P: '1' })), true);
});

test('valor do ciclo: mensal soma adicionais; anual cobra adicionais pelos meses cobrados', () => {
  assert.equal(cycleTotal(pro, normalizeAddons({ MEDIA_P: 1, MEDIA_GG: 1 })), 70);
  const annual = { ...pro, billingPeriod: 'ANNUAL', billingCycleMonths: 12, amount: 200, monthsCharged: 10 };
  assert.equal(cycleTotal(annual, normalizeAddons({ MEDIA_P: 1 })), 300);
});

test('rótulos do estado', () => {
  assert.equal(modeLabel('CHARGE_NOW', 'PENDING_PAYMENT'), 'Aguardando pagamento');
  assert.equal(modeLabel('APPLY_NOW_CARRY', 'APPLIED'), 'Aplicada (diferença na próxima fatura)');
  assert.equal(modeLabel('SCHEDULED', 'SCHEDULED'), 'Agendada para o fim do período');
});
