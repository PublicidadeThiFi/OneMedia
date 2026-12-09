import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as m from '../src/lib/marketingEmails.ts';

test('personalização e parágrafos iguais ao servidor', () => {
  assert.equal(m.personalize('Olá, {{nome}}!', 'Ana Souza'), 'Olá, Ana!');
  assert.equal(m.personalize('Olá, {{ nome }}!', ''), 'Olá!');
  assert.deepEqual(m.paragraphs('a\nb\n\n\nc'), ['a b', 'c']);
});

test('validação do rascunho', () => {
  assert.deepEqual(m.draftProblems({ ...m.EMPTY_DRAFT, subject: 'Oi', body: 'Texto' }), []);
  assert.equal(m.draftProblems({ ...m.EMPTY_DRAFT, subject: 'Oi', body: 'x', ctaLabel: 'Ver', ctaUrl: 'http://a' }).length, 1);
  assert.equal(m.draftProblems({ ...m.EMPTY_DRAFT, subject: 'Oi', body: 'x', ctaLabel: 'Ver' }).length, 1);
  assert.equal(m.draftProblems({ ...m.EMPTY_DRAFT, subject: 'Oi', body: 'x', statuses: [] }).length, 1);
});

test('payload vazio vira null e status legível', () => {
  assert.deepEqual(m.draftPayload({ ...m.EMPTY_DRAFT, subject: ' A ', body: 'b' }).ctaUrl, null);
  const stats = { sent: 0, failed: 0, skipped: 0, queued: 3, opened: 0, unsubscribed: 0 };
  assert.equal(m.campaignStatusLabel({ status: 'SENDING', stats }), 'Enviando (3 na fila)');
  assert.equal(m.rate(1, 3), '33%');
  assert.equal(m.rate(1, 0), '0%');
});

test('erros conhecidos mostram a mensagem do servidor', () => {
  const err = { response: { data: { code: 'AUTOMATION_QUOTA_EXCEEDED', message: 'Cota do mês esgotada' } } };
  assert.equal(m.marketingErrorMessage(err, 'x'), 'Cota do mês esgotada');
  assert.equal(m.marketingErrorMessage(new Error('rede'), 'falhou'), 'falhou');
});

test('rota pública de descadastro registrada', () => {
  const app = readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8');
  assert.match(app, /descadastrar/);
});
