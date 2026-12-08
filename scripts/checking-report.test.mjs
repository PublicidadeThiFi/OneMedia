import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_CHECKING_OPTIONS,
  checkingPeriodError,
  checkingQuery,
  persistableCheckingOptions,
  restoreCheckingOptions,
} from '../src/lib/checkingReport.ts';

test('padrão e restauração segura', () => {
  assert.deepEqual(restoreCheckingOptions(null), DEFAULT_CHECKING_OPTIONS);
  assert.deepEqual(restoreCheckingOptions('{quebrado'), DEFAULT_CHECKING_OPTIONS);
  const r = restoreCheckingOptions(JSON.stringify({ title: 'Checking Gov', photos: 'all', gps: false, notes: 'x', from: '2026-01-01', photosX: 1 }));
  assert.equal(r.title, 'Checking Gov');
  assert.equal(r.photos, 'all');
  assert.equal(r.gps, false);
  assert.equal(r.notes, '');
  assert.equal(r.from, '');
  assert.equal(restoreCheckingOptions(JSON.stringify({ photos: 'todas' })).photos, 'three');
});

test('salva só as preferências, não período nem observações', () => {
  const saved = JSON.parse(persistableCheckingOptions({ ...DEFAULT_CHECKING_OPTIONS, notes: 'n', from: '2026-01-01' }));
  assert.equal('notes' in saved, false);
  assert.equal('from' in saved, false);
});

test('monta a consulta', () => {
  const q = checkingQuery({ ...DEFAULT_CHECKING_OPTIONS, gps: false, notes: '  ok ', from: '2026-11-01', to: 'x' });
  assert.deepEqual(q, { photos: 'three', installation: '1', gps: '0', dooh: '1', signature: '1', title: 'Relatório de checking', notes: 'ok', from: '2026-11-01' });
  assert.equal(checkingPeriodError({ ...DEFAULT_CHECKING_OPTIONS, from: '2026-12-01', to: '2026-11-01' }), 'A data inicial é depois da final.');
  assert.equal(checkingPeriodError(DEFAULT_CHECKING_OPTIONS), null);
});
