import test from 'node:test';
import assert from 'node:assert/strict';
import { flattenHits, isSameAppPage, safeAppLink, timeAgo } from '../src/lib/globalSearch.ts';

test('mesma página e links seguros', () => {
  assert.equal(isSameAppPage('/app/campaigns?campaignId=1', '/app/campaigns'), true);
  assert.equal(isSameAppPage('/app/clients?clientId=1', '/app/campaigns'), false);
  assert.equal(safeAppLink('/app/proposals?proposalId=ab-12'), '/app/proposals?proposalId=ab-12');
  assert.equal(safeAppLink('https://evil.example/app/x'), null);
  assert.equal(safeAppLink('/app/x?a=<script>'), null);
  assert.equal(safeAppLink(null), null);
});

test('lista plana e tempo relativo', () => {
  assert.deepEqual(flattenHits([{ key: 'a', label: 'A', items: [{ id: '1', title: 't', subtitle: null, link: '/app/x' }] }, { key: 'b', label: 'B', items: [] }]).map((h) => h.id), ['1']);
  const now = new Date('2026-12-08T12:00:00Z');
  assert.equal(timeAgo('2026-12-08T11:59:40Z', now), 'agora');
  assert.equal(timeAgo('2026-12-08T11:30:00Z', now), 'há 30 min');
  assert.equal(timeAgo('2026-12-08T09:00:00Z', now), 'há 3 h');
  assert.equal(timeAgo('2026-12-07T10:00:00Z', now), 'ontem');
  assert.equal(timeAgo('2026-12-01T12:00:00Z', now), 'há 7 dias');
});
