import test from 'node:test';
import assert from 'node:assert/strict';
import { artworkProblem, fileSize, invoiceStatusLabel, requestStatusLabel, requestStatusTone } from '../src/lib/campaignPortal.ts';

test('situação dos pedidos', () => {
  assert.equal(requestStatusLabel({ kind: 'ARTWORK', status: 'CHANGES' }), 'Precisa de ajuste');
  assert.equal(requestStatusLabel({ kind: 'ARTWORK', status: 'APPROVED' }), 'Arte aprovada');
  assert.equal(requestStatusLabel({ kind: 'RENEWAL', status: 'DONE' }), 'Respondido');
  assert.equal(requestStatusTone({ kind: 'RENEWAL', status: 'NEW' }), 'gray');
});

test('cobranças: em aberto que passou do vencimento aparece como vencida', () => {
  const now = new Date('2027-02-10T15:00:00Z');
  assert.equal(invoiceStatusLabel('ABERTA', '2027-02-05T12:00:00Z', now), 'Vencida');
  assert.equal(invoiceStatusLabel('ABERTA', '2027-02-15T12:00:00Z', now), 'Em aberto');
  assert.equal(invoiceStatusLabel('PAGA', '2027-01-05T12:00:00Z', now), 'Paga');
});

test('arte: nome, arquivo e tamanho', () => {
  assert.equal(artworkProblem(null, ''), 'Informe seu nome.');
  assert.equal(artworkProblem(null, 'Ana'), 'Escolha o arquivo da arte.');
  assert.equal(artworkProblem({ size: 60 * 1024 * 1024 }, 'Ana'), 'O arquivo passa de 50 MB.');
  assert.equal(artworkProblem({ size: 10 }, 'Ana'), null);
  assert.equal(fileSize(1536), '2 KB');
});
