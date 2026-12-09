import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../src/lib/integrations.ts';

test('rótulos de evento e de entrega', () => {
  assert.equal(m.eventLabel('invoice.paid'), 'Cobrança paga');
  assert.equal(m.eventLabel('x.y'), 'x.y');
  assert.equal(m.deliveryStatusLabel({ status: 'DELIVERED', responseStatus: 200, error: null }), 'Entregue (200)');
  assert.match(m.deliveryStatusLabel({ status: 'RETRYING', responseStatus: 500, error: 'HTTP_500' }), /respondeu 500/);
  assert.match(m.deliveryStatusLabel({ status: 'FAILED', responseStatus: null, error: 'WEBHOOK_TIMEOUT' }), /10 s/);
});

test('validação do endereço do webhook', () => {
  assert.equal(m.webhookUrlHint('https://exemplo.com.br/hook'), null);
  assert.match(m.webhookUrlHint('http://exemplo.com.br/hook'), /https/);
  assert.match(m.webhookUrlHint('https://localhost/x'), /interno/);
  assert.match(m.webhookUrlHint('https://a:b@exemplo.com.br'), /usuário/);
  assert.match(m.webhookUrlHint('nada'), /inválido/);
});

test('base pública da API', () => {
  assert.equal(m.publicApiBase('https://api.onemediaap.com.br/api'), 'https://api.onemediaap.com.br/api/v1');
  assert.equal(m.publicApiBase('/api'), 'https://api.onemediaap.com.br/api/v1');
  assert.match(m.curlExample('https://x/api/v1'), /X-API-Key: SUA_CHAVE/);
});
