import test from 'node:test';
import assert from 'node:assert/strict';
import { countEnabled, parseRecipients, readClientEmailSettings } from '../src/lib/clientEmails.ts';

test('configuração: só true liga', () => {
  const s = readClientEmailSettings({ campaignLive: true, proposalApproved: 'sim', billing: { after1: true } });
  assert.equal(s.campaignLive, true);
  assert.equal(s.proposalApproved, false);
  assert.equal(s.billing.after1, true);
  assert.equal(s.billing.before3, false);
  assert.equal(countEnabled(s), 2);
  assert.equal(countEnabled(readClientEmailSettings(null)), 0);
});

test('destinatários', () => {
  assert.deepEqual(parseRecipients(''), []);
  assert.deepEqual(parseRecipients('A@b.com; c@d.com.br, a@b.com'), ['a@b.com', 'c@d.com.br']);
  assert.equal(parseRecipients('x@y'), null);
  assert.equal(parseRecipients('a@b.co,b@b.co,c@b.co,d@b.co,e@b.co,f@b.co'), null);
});
