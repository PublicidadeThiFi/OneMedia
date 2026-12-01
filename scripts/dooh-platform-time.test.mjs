import assert from 'node:assert/strict';
import test from 'node:test';
import { buildGuidedSchedulePlan } from '../src/lib/doohGuidedPublicationContract.ts';
import { initialPublicationError } from '../src/lib/doohGuidedInitialPublicationContract.ts';
import { scheduleLocalHint } from '../src/lib/doohUxLocalTime.ts';

const platformZone = 'America/Sao_Paulo';
const id = '11111111-1111-4111-8111-111111111111';

test('interprets the selected schedule zone independently of the user device', () => {
  const plan = buildGuidedSchedulePlan(
    id, '2026-12-01T16:40', '2026-12-15T16:30', platformZone,
    [], '08:00', '20:00', Date.parse('2026-12-01T19:35:00Z'), true,
  );
  assert.equal(plan?.startsAt, '2026-12-01T19:40:00.000Z');
  assert.equal(plan?.endsAt, '2026-12-15T19:30:00.000Z');
  assert.equal(plan?.dailyStartMinute, 480);
  assert.equal(plan?.dailyEndMinute, 1200);
});

test('shows the local date if conversion crosses midnight', () => {
  assert.equal(scheduleLocalHint('2026-12-01T00:30', platformZone, 'America/Manaus', true), '30/11/2026 às 23:30');
  assert.equal(scheduleLocalHint('2026-12-01T08:00', platformZone, 'America/Manaus', true), '07:00');
  assert.equal(scheduleLocalHint('2026-12-01T08:00', platformZone, platformZone, true), null);
});

test('explains the rejected window in user-facing language', () => {
  assert.match(initialPublicationError({ response: { data: {
    code: 'DOOH_GUIDED_SCHEDULE_WINDOW_INVALID', reason: 'START_IN_PAST',
  } } }), /O horário de início já passou/);
});
