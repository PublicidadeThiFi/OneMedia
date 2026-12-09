import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as mod from '../src/lib/privacy.ts';

test('confirmação aceita a palavra sem diferenciar maiúsculas', () => {
  assert.equal(mod.confirmationMatches(' excluir ', 'EXCLUIR'), true);
  assert.equal(mod.confirmationMatches('excluí', 'EXCLUIR'), false);
});

test('nome do arquivo exportado sem acentos', () => {
  assert.equal(mod.exportFileName('João Titular', new Date('2026-12-09T12:00:00Z')), 'dados-joao-titular-2026-12-09.json');
  assert.equal(mod.exportFileName('', new Date('2026-12-09T12:00:00Z')), 'dados-titular-2026-12-09.json');
});

test('mensagens de erro conhecidas', () => {
  assert.equal(mod.privacyErrorMessage({ response: { data: { code: 'INVALID_PASSWORD' } } }, 'x'), 'Senha incorreta.');
  assert.equal(mod.privacyErrorMessage({ response: { data: { code: 'LAST_ADMIN', message: 'único admin' } } }, 'x'), 'único admin');
  assert.equal(mod.privacyErrorMessage(new Error('rede'), 'falhou'), 'falhou');
});

test('rótulos de status', () => {
  assert.equal(mod.statusLabel('operational'), 'Funcionando');
  assert.equal(mod.statusHeadline('unreachable'), 'Não conseguimos falar com o servidor');
  assert.equal(mod.STATUS_COMPONENTS.length, 3);
});

test('rota /status registrada e pré-renderizada', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(app, /case '\/status'/);
  const pre = readFileSync(new URL('./prerender-public-routes.mjs', import.meta.url), 'utf8');
  assert.match(pre, /path: '\/status'/);
});
