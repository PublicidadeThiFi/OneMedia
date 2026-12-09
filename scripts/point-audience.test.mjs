import test from 'node:test';
import assert from 'node:assert/strict';
import { estimateDaily, fetchCityPopulation, formatInt, vehiclesFor } from '../src/lib/pointAudience.ts';

const base = { roadType: 'ARTERIAL', vehicleSource: 'TIPICO_VIA', vehiclesPerDay: '', occupancy: '', pedestriansPerDay: '', visibility: 'MEDIA' };

test('mesma conta do servidor', () => {
  assert.equal(estimateDaily(base), 18750);
  assert.equal(estimateDaily({ ...base, roadType: 'LOCAL', vehicleSource: 'CONTAGEM_PROPRIA', vehiclesPerDay: '10.000', occupancy: '2', pedestriansPerDay: '1000', visibility: 'ALTA' }), 15750);
  assert.equal(vehiclesFor({ ...base, vehicleSource: 'ORGAO_TRANSITO', vehiclesPerDay: '' }), null);
  assert.equal(estimateDaily({ ...base, occupancy: '0,5' }), null);
  assert.equal(formatInt(1350000), (1350000).toLocaleString('pt-BR'));
});

test('população do IBGE pelo nome da cidade, sem acento', async () => {
  const calls = [];
  const fake = async (url) => {
    calls.push(url);
    if (url.includes('/municipios')) return { ok: true, json: async () => [{ id: 5300108, nome: 'Brasília' }] };
    return { ok: true, json: async () => [{ resultados: [{ series: [{ serie: { 2022: '2817381' } }] }] }] };
  };
  assert.equal(await fetchCityPopulation('brasilia', 'df', fake), 2817381);
  assert.match(calls[1], /N6%5B5300108%5D/);
  assert.equal(await fetchCityPopulation('Cidade Inexistente', 'DF', fake), null);
  assert.equal(await fetchCityPopulation('Brasília', 'Distrito', fake), null);
});
