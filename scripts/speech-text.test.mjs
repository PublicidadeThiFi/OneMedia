import test from 'node:test';
import assert from 'node:assert/strict';
import { joinDictation } from '../src/lib/speechText.ts';

test('ditado entra no fim do texto sem espaço duplo', () => {
  assert.equal(joinDictation('', 'quero uma proposta para a padaria'), 'Quero uma proposta para a padaria');
  assert.equal(joinDictation('Cliente Padaria.', ' 3 outdoors  em janeiro '), 'Cliente Padaria. 3 outdoors em janeiro');
  assert.equal(joinDictation('Oi ', 'tudo bem'), 'Oi tudo bem');
  assert.equal(joinDictation('Oi', '   '), 'Oi');
});
