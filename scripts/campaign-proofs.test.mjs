import test from 'node:test';
import assert from 'node:assert/strict';
import { describeDistance, describeProofSource, proofErrorMessage } from '../src/lib/campaignProofs.ts';

test('fonte da data e do local', () => {
  assert.equal(describeProofSource({ takenAtSource: 'EXIF', locationSource: 'EXIF' }), 'Data da câmera • GPS da foto');
  assert.equal(describeProofSource({ takenAtSource: 'UPLOAD', locationSource: null }), 'Data do envio • sem localização');
  assert.equal(describeProofSource({ takenAtSource: 'DEVICE', locationSource: 'DEVICE' }), 'Data do arquivo • local do aparelho');
});

test('distância até o ponto', () => {
  assert.equal(describeDistance(null), null);
  assert.deepEqual(describeDistance(12), { text: 'No local (12 m do ponto)', far: false });
  assert.deepEqual(describeDistance(450), { text: '450 m do ponto', far: true });
  assert.equal(describeDistance(2500).text, '2,5 km do ponto');
});

test('mensagem de erro do envio', () => {
  assert.equal(proofErrorMessage({ response: { status: 400, data: { message: 'Esta face não faz parte da campanha' } } }), 'Esta face não faz parte da campanha');
  assert.match(proofErrorMessage({ response: { status: 413 } }), /20 MB/);
  assert.match(proofErrorMessage({}), /Tente de novo/);
});
