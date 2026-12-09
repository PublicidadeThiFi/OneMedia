import test from 'node:test';
import assert from 'node:assert/strict';
import * as m from '../src/lib/menuMarketplaceBridge.ts';

const mem = () => { const d = {}; return { getItem: (k) => d[k] ?? null, setItem: (k, v) => { d[k] = v; } }; };
const P1 = '68553807-cc90-422d-96d1-79ed80772998';
const P2 = '11111111-2222-4333-8444-555555555555';

test('caminho do cardápio guarda só token, promoções e dono; agência nunca', () => {
  assert.equal(m.buildMenuAccessPath({ token: 'abc', flow: 'default' }), '/menu?token=abc');
  assert.equal(m.buildMenuAccessPath({ token: 'abc', flow: 'promotions', ownerCompanyId: P2 }), `/menu?token=abc&flow=promotions&ownerCompanyId=${P2}`);
  assert.equal(m.buildMenuAccessPath({ token: 'abc', flow: 'agency' }), null);
  assert.equal(m.buildMenuAccessPath({ token: '' }), null);
  assert.equal(m.buildMenuAccessPath({ token: 'abc', ownerCompanyId: 'x' }), '/menu?token=abc');
});

test('lembra o cardápio por exibidor, troca o antigo e ignora lixo', () => {
  const s = mem();
  assert.ok(m.rememberMenuAccess({ partnerId: P1, partnerName: 'Exibidor', menuPath: '/menu?token=a', totalPoints: 7 }, s));
  m.rememberMenuAccess({ partnerId: P1, partnerName: 'Exibidor', menuPath: '/menu?token=b', totalPoints: 8 }, s);
  assert.equal(m.readMenuAccessList(s).length, 1);
  assert.equal(m.readMenuAccess(P1, s).menuPath, '/menu?token=b');
  assert.equal(m.rememberMenuAccess({ partnerId: 'nao-uuid', menuPath: '/menu?token=a' }, s), null);
  assert.equal(m.rememberMenuAccess({ partnerId: P2, menuPath: null }, s), null);
  assert.equal(m.readMenuAccess(P2, s), null);
  s.setItem(m.MENU_ACCESS_STORAGE_KEY, JSON.stringify([{ partnerId: P2, menuPath: 'https://mal.com' }, 'x']));
  assert.deepEqual(m.readMenuAccessList(s), []);
  s.setItem(m.MENU_ACCESS_STORAGE_KEY, '{quebrado');
  assert.deepEqual(m.readMenuAccessList(s), []);
});

test('limite de exibidores lembrados', () => {
  const s = mem();
  for (let i = 0; i < 25; i += 1) {
    const id = `11111111-2222-4333-8444-${String(i).padStart(12, '0')}`;
    m.rememberMenuAccess({ partnerId: id, menuPath: `/menu?token=${i}` }, s);
  }
  assert.equal(m.readMenuAccessList(s).length, m.MENU_ACCESS_LIMIT);
  assert.equal(m.readMenuAccessList(s)[0].menuPath, '/menu?token=24');
});

test('caminhos do marketplace e contagem exclusiva', () => {
  assert.equal(m.marketplacePointPath('painel a'), '/pontos/painel%20a');
  assert.equal(m.marketplacePointPath(''), null);
  assert.equal(m.marketplacePartnerPath(P1), `/exibidor/${P1}`);
  assert.equal(m.marketplacePartnerPath('x'), null);
  assert.equal(m.exclusiveMenuPointsCount(10, 3), 7);
  assert.equal(m.exclusiveMenuPointsCount(2, 5), 0);
});

test('origem do carrinho do cardápio: guarda link, ignora agência', () => {
  const o = m.menuCartOriginFromSearch(`?token=abc&flow=promocoes&ownerCompanyId=${P2}&uf=DF`);
  assert.equal(o.flow, 'promotions');
  assert.equal(m.menuCartOriginFromSearch('?token=abc&flow=agencia'), null);
  assert.equal(m.buildMenuAccessPath({ token: 'abc', flow: 'agência' }), null);
  assert.deepEqual(m.menuCartOriginFromSearch('?token=abc&uf=DF'), { token: 'abc', flow: 'default', ownerCompanyId: null, menuPath: '/menu?token=abc' });
  assert.deepEqual(m.menuCartOriginFromSearch('?token=abc&flow=promotions'), { token: 'abc', flow: 'promotions', ownerCompanyId: null, menuPath: '/menu?token=abc&flow=promotions' });
  assert.equal(m.menuCartOriginFromSearch('?token=abc&flow=agency'), null);
  assert.equal(m.menuCartOriginFromSearch('?uf=DF'), null);
  const s = mem();
  m.saveMenuCartOrigin(m.menuCartOriginFromSearch(`?token=abc&ownerCompanyId=${P2}`), s);
  assert.equal(m.readMenuCartOrigin(s).ownerCompanyId, P2);
  m.saveMenuCartOrigin(null, s);
  assert.equal(m.readMenuCartOrigin(s), null);
  s.setItem(m.MENU_CART_ORIGIN_KEY, '{"token":"x","flow":"agency"}');
  assert.equal(m.readMenuCartOrigin(s), null);
});
