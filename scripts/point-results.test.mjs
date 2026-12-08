import test from 'node:test';
import assert from 'node:assert/strict';
import { alertText, periodRange, sortRows, toCsv } from '../src/lib/pointResults.ts';

test('período termina no mês escolhido', () => {
  assert.deepEqual(periodRange('2027-02', 'month'), { from: '2027-02', to: '2027-02' });
  assert.deepEqual(periodRange('2027-02', 'quarter'), { from: '2026-12', to: '2027-02' });
  assert.deepEqual(periodRange('2027-01', 'year'), { from: '2026-02', to: '2027-01' });
});

test('texto do alerta', () => {
  assert.equal(alertText({ kind: 'ALVARA', daysLeft: 1 }), 'Alvará vence em 1 dia');
  assert.equal(alertText({ kind: 'CONTRATO', daysLeft: 0 }), 'Contrato vence hoje');
  assert.equal(alertText({ kind: 'CONTRATO', daysLeft: -3 }), 'Contrato vencido há 3 dias');
});

const row = (name, result, revenue, margin, occ) => ({
  mediaPointId: name, name, type: 'OOH', city: 'Brasília', state: 'DF', units: 1, occupancyPct: occ,
  revenue: { rent: revenue, upfront: 0, other: 0, total: revenue },
  costs: { ownerRent: 0, fees: 0, cash: 0, total: revenue - result }, result, marginPct: margin, documents: 0,
});

test('ordenação: pior resultado primeiro; margem sem receita vai antes', () => {
  const rows = [row('B', 10, 100, 10, 50), row('A', -5, 0, null, 0), row('C', 50, 500, 10, 90)];
  assert.deepEqual(sortRows(rows, 'result').map((r) => r.name), ['A', 'B', 'C']);
  assert.deepEqual(sortRows(rows, 'revenue').map((r) => r.name), ['C', 'B', 'A']);
  assert.deepEqual(sortRows(rows, 'margin').map((r) => r.name), ['A', 'B', 'C']);
  assert.deepEqual(sortRows(rows, 'name').map((r) => r.name), ['A', 'B', 'C']);
});

test('CSV com ponto e vírgula e decimais com vírgula', () => {
  const csv = toCsv({ rows: [row('Av. "Central"; 1', 12.5, 100, 12.5, 50)] });
  const [, line] = csv.split('\n');
  assert.ok(line.startsWith('"Av. ""Central""; 1";Brasília;DF;1;50;100;'));
  assert.ok(line.endsWith(';12,5;12,5'));
});
