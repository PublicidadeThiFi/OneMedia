import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../src/lib/marketplaceCities.ts';

test('slug e caminho da cidade', () => {
  assert.equal(m.citySlug('Águas Claras'), 'aguas-claras');
  assert.equal(m.citySlug("Santa Bárbara d'Oeste"), 'santa-barbara-d-oeste');
  assert.equal(m.cityPath('DF', 'Águas Claras'), '/cidades/df/aguas-claras');
  assert.deepEqual(m.parseCityPath('/cidades/df/aguas-claras'), { uf: 'DF', slug: 'aguas-claras' });
  assert.equal(m.parseCityPath('/cidades/df'), null);
  assert.equal(m.parseCityPath('/cidades/dff/x'), null);
});

test('resolve a cidade pelo slug e monta a busca', () => {
  const list = [{ state: 'DF', cities: ['Águas Claras', 'Brasília'] }];
  assert.deepEqual(m.resolveCity(list, 'df', 'brasilia'), { state: 'DF', city: 'Brasília' });
  assert.equal(m.resolveCity(list, 'GO', 'brasilia'), null);
  assert.equal(m.citySearch('DF', 'Águas Claras'), '?state=DF&city=%C3%81guas+Claras');
  assert.match(m.cityTitle('DF', 'Brasília'), /Brasília - DF/);
});

test('caminho da vitrine do exibidor', () => {
  const id = '68553807-cc90-422d-96d1-79ed80772998';
  assert.equal(m.partnerPath(id.toUpperCase()), `/exibidor/${id}`);
  assert.equal(m.parsePartnerPath(`/exibidor/${id}`), id);
  assert.equal(m.parsePartnerPath('/exibidor/abc'), null);
});
