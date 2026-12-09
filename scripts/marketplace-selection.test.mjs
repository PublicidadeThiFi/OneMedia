import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../src/lib/marketplaceSelection.ts';

const mem = () => { const d = {}; return { getItem: (k) => d[k] ?? null, setItem: (k, v) => { d[k] = v; } }; };
const item = (slug, partnerName = 'A') => ({ slug, name: slug, where: 'Brasília - DF', partnerName, startDate: '2027-01-01', endDate: '2027-01-15', campaignType: 'BIWEEKLY' });

test('adiciona, atualiza período, remove e limita a 10', () => {
  const s = mem();
  assert.equal(m.addToSelection(item('a'), s), true);
  assert.equal(m.addToSelection({ ...item('a'), endDate: '2027-01-31', campaignType: 'MONTHLY' }, s), true);
  assert.equal(m.readSelection(s).length, 1);
  assert.equal(m.readSelection(s)[0].campaignType, 'MONTHLY');
  for (let i = 0; i < 12; i += 1) m.addToSelection(item(`p${i}`), s);
  assert.equal(m.readSelection(s).length, 10);
  assert.equal(m.addToSelection(item('extra'), s), false);
  m.removeFromSelection('a', s);
  assert.equal(m.readSelection(s).some((i) => i.slug === 'a'), false);
  m.clearSelection(s);
  assert.deepEqual(m.readSelection(s), []);
});

test('descarta itens inválidos e agrupa por exibidor', () => {
  assert.equal(m.sanitizeSelection([{ slug: '../x', startDate: '2027-01-01', endDate: '2027-01-02', campaignType: 'MONTHLY' }]).length, 0);
  assert.equal(m.sanitizeSelection([{ ...item('a'), campaignType: 'X' }]).length, 0);
  assert.equal(m.sanitizeSelection('lixo').length, 0);
  const groups = m.groupByPartner([item('a', 'X'), item('b', 'Y'), item('c', 'X')]);
  assert.deepEqual(groups.map((g) => [g.partnerName, g.items.length]), [['X', 2], ['Y', 1]]);
});
