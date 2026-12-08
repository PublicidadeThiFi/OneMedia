import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

test('rota pública /acompanhar/:token existe e a página não é indexada', () => {
  assert.match(read('src/App.tsx'), /\\\/acompanhar\\\/\[\^\/\]\+\$/);
  const page = read('src/pages/acompanhar-campanha.tsx');
  assert.match(page, /noindex/);
  assert.match(page, /\/public\/campaign-progress\//);
  assert.doesNotMatch(page, /amount|price|valor total/i);
});

test('cartão do link só para comercial e administrativo', () => {
  const drawer = read('src/components/campaigns/CampaignDetailsDrawer.tsx');
  assert.match(drawer, /canShareCampaign && <CampaignShareCard/);
  assert.match(drawer, /'COMERCIAL' \|\| String\(role\) === 'ADMINISTRATIVO'/);
});
