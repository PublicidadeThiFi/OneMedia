import test from 'node:test';
import assert from 'node:assert/strict';
import { depositAmount, depositHeadline, depositStatusLabel, isWalletId } from '../src/lib/proposalDepositView.ts';

test('valor do sinal', () => {
  assert.equal(depositAmount(3000, 30), 900);
  assert.equal(depositAmount(1234.56, 10), 123.46);
});

test('carteira Asaas', () => {
  assert.equal(isWalletId('0b763922-aa88-4cbe-a567-e3fe8511fa06'), true);
  assert.equal(isWalletId(' 0B763922-AA88-4CBE-A567-E3FE8511FA06 '), true);
  assert.equal(isWalletId('abc'), false);
});

test('textos da página pública', () => {
  assert.equal(depositHeadline({ available: false }, 'ENVIADA'), '');
  assert.match(depositHeadline({ available: true, percent: 30, amount: 900 }, 'ENVIADA'), /Ao aprovar a proposta.*30%/);
  assert.match(depositHeadline({ available: true, percent: 30, amount: 900 }, 'APROVADA'), /Proposta aprovada/);
  assert.match(depositHeadline({ available: true, deposit: { status: 'PAID', amount: 900 } }, 'APROVADA'), /pago/);
  assert.equal(depositStatusLabel('PENDING'), 'Aguardando Pix');
});
