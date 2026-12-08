import test from 'node:test';
import assert from 'node:assert/strict';
import { formatDocument, isValidDocument, normalizeVerificationCode, signFormProblem } from '../src/lib/proposalSignature.ts';

test('CPF e CNPJ', () => {
  assert.equal(isValidDocument('529.982.247-25'), true);
  assert.equal(isValidDocument('52998224724'), false);
  assert.equal(isValidDocument('11.222.333/0001-81'), true);
  assert.equal(isValidDocument('000.000.000-00'), false);
  assert.equal(isValidDocument('123'), false);
});

test('máscara enquanto digita', () => {
  assert.equal(formatDocument('5299822'), '529.982.2');
  assert.equal(formatDocument('52998224725'), '529.982.247-25');
  assert.equal(formatDocument('11222333000181'), '11.222.333/0001-81');
});

test('o que falta para assinar', () => {
  assert.equal(signFormProblem({ name: 'Maria', document: '52998224725', accept: true }), 'Informe seu nome completo.');
  assert.equal(signFormProblem({ name: 'Maria Souza', document: '1', accept: true }), 'Informe um CPF ou CNPJ válido.');
  assert.equal(signFormProblem({ name: 'Maria Souza', document: '52998224725', accept: false }), 'Marque que leu e concorda com a proposta.');
  assert.equal(signFormProblem({ name: 'Maria Souza', document: '529.982.247-25', accept: true }), null);
});

test('código de verificação', () => {
  assert.equal(normalizeVerificationCode(' abcde fghjk '), 'ABCDE-FGHJK');
  assert.equal(normalizeVerificationCode('ABCDE-FGHJK'), 'ABCDE-FGHJK');
});
