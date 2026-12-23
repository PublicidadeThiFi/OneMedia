#!/usr/bin/env node
// Gera uma cópia de dist/index.html para cada rota pública conhecida, com
// título, descrição e tags de compartilhamento próprias, mais robots.txt e
// sitemap.xml.
//
// Por quê: o GitHub Pages só encontra arquivos reais. Sem uma cópia por rota,
// toda URL que não seja "/" cai no 404.html e o Google e a prévia de links do
// WhatsApp recebem HTTP 404, mesmo que o app abra depois do redirecionamento.
//
// Rotas com identificador privado (/p/:hash, /mapa/:id, /mk) continuam no
// fallback do 404.html: não devem ser indexadas e não são conhecidas no build.
//
// Variáveis (todas opcionais):
//   SITE_URL         origem pública do site (padrão https://onemediaap.com.br)
//   VITE_API_URL     base da API, ex.: https://api.onemediaap.com.br/api
//   PRERENDER_FETCH  "0" para não buscar os pontos do marketplace na API
//   PRERENDER_MAX_POINTS  limite de páginas de ponto (padrão 2000)

import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(ROOT, 'dist');
const SITE_URL = String(process.env.SITE_URL || 'https://onemediaap.com.br').replace(/\/+$/, '');
const API_URL = String(process.env.VITE_API_URL || '').trim().replace(/\/+$/, '');
const FETCH_POINTS = process.env.PRERENDER_FETCH !== '0' && /^https:\/\//.test(API_URL);
const MAX_POINTS = Math.max(0, Number(process.env.PRERENDER_MAX_POINTS || 2000) || 0);
const PAGE_SIZE = 6; // único tamanho aceito por /public/marketplace/points
const DEFAULT_IMAGE = `${SITE_URL}/favicon.png`;
const SITE_NAME = 'OneMedia';

const DEFAULT_DESCRIPTION =
  'Plataforma de gestão de mídia OOH e DOOH: inventário, propostas, campanhas, telas digitais e marketplace de pontos de mídia exterior.';

const SALES_PAGE = {
  title: 'Sistema de gestão para mídia exterior OOH e DOOH | OneMedia',
  description: 'Venda, opere e receba pela sua mídia num lugar só: inventário, propostas, campanhas, telas digitais, cobrança, NFS-e e o Guaxi, assistente no WhatsApp.',
};

// canonicalPath: a página é cópia de outra; não entra no sitemap.
// index: true = entra no sitemap e pode ser indexada.
const STATIC_ROUTES = [
  { path: '/', index: true, ...SALES_PAGE },
  { path: '/marketplace', index: true, title: 'Marketplace de mídia OOH e DOOH | OneMedia', description: 'Encontre outdoors, painéis de LED e pontos de mídia exterior por cidade, veja preço e disponibilidade e peça sua proposta direto ao exibidor.' },
  { path: '/buscar', index: true, title: 'Buscar pontos de mídia exterior | OneMedia', description: 'Busque outdoors, painéis de LED e mídia exterior por cidade, tipo, preço e disponibilidade.' },
  // Endereço antigo da página de vendas: abre a principal e aponta para ela no Google.
  { path: '/home', index: true, canonicalPath: '/', ...SALES_PAGE },
  { path: '/planos', index: true, title: 'Planos | OneMedia', description: 'Planos da OneMedia para exibidores de mídia OOH e DOOH.' },
  { path: '/cadastro', index: true, title: 'Criar conta | OneMedia', description: 'Crie a conta da sua empresa de mídia exterior na OneMedia.' },
  { path: '/contato', index: true, title: 'Contato | OneMedia', description: 'Fale com a equipe OneMedia.' },
  { path: '/termos', index: true, title: 'Termos de uso | OneMedia' },
  { path: '/privacidade', index: true, title: 'Política de privacidade | OneMedia' },
  { path: '/seguranca', index: true, title: 'Como reconhecer uma mensagem da OneMedia', description: 'Saiba conferir se um e-mail, WhatsApp ou cobrança é mesmo da OneMedia e o que fazer se desconfiar de golpe.' },
  { path: '/demonstracao', index: true, title: 'Veja a OneMedia funcionando | OneMedia', description: 'Vídeo de 2 minutos com inventário, mapa, propostas, PI, campanhas, cobrança e telas digitais na OneMedia.' },
  // Só para quem recebe o link: fora do sitemap e com noindex.
  { path: '/fundadores', index: false, title: 'Clientes fundadores | OneMedia', description: 'Até 10 exibidoras vão usar a OneMedia antes do lançamento, com 14 dias grátis e metade da mensalidade por 6 meses.' },
  { path: '/menu', index: true, title: 'Cardápio de pontos de mídia | OneMedia', description: 'Escolha estado, cidade e pontos de mídia exterior e envie seu pedido direto ao exibidor.' },
  { path: '/menu/uf', index: false, title: 'Escolha o estado | OneMedia' },
  { path: '/menu/cidades', index: false, title: 'Escolha a cidade | OneMedia' },
  { path: '/menu/pontos', index: false, title: 'Pontos disponíveis | OneMedia' },
  { path: '/menu/detalhe', index: false, title: 'Detalhe do ponto | OneMedia' },
  { path: '/menu/faces', index: false, title: 'Faces do ponto | OneMedia' },
  { path: '/menu/carrinho', index: false, title: 'Carrinho | OneMedia' },
  { path: '/menu/checkout', index: false, title: 'Finalizar pedido | OneMedia' },
  { path: '/menu/enviado', index: false, title: 'Pedido enviado | OneMedia' },
  { path: '/menu/acompanhar', index: false, title: 'Acompanhar pedido | OneMedia' },
  { path: '/menu/proposta', index: false, title: 'Proposta | OneMedia' },
  { path: '/menu/dono', index: false, title: 'Pedidos recebidos | OneMedia' },
  { path: '/menu/dono/enviada', index: false, title: 'Proposta enviada | OneMedia' },
  { path: '/menu/dono/revisao', index: false, title: 'Revisão do pedido | OneMedia' },
  { path: '/menu/dono/aprovada', index: false, title: 'Proposta aprovada | OneMedia' },
  { path: '/marketplace/entrar', index: false, title: 'Entrar | OneMedia Marketplace' },
  { path: '/marketplace/cadastro', index: false, title: 'Criar conta | OneMedia Marketplace' },
  { path: '/marketplace/solicitacoes', index: false, title: 'Minhas solicitações | OneMedia Marketplace' },
  { path: '/marketplace/mensagens', index: false, title: 'Mensagens | OneMedia Marketplace' },
  { path: '/marketplace/perfil', index: false, title: 'Meu perfil | OneMedia Marketplace' },
  { path: '/marketplace/verificar-email', index: false, title: 'Verificar e-mail | OneMedia Marketplace' },
  { path: '/marketplace/esqueci-senha', index: false, title: 'Esqueci a senha | OneMedia Marketplace' },
  { path: '/marketplace/redefinir-senha', index: false, title: 'Redefinir senha | OneMedia Marketplace' },
  { path: '/status', index: false, title: 'Status do sistema | OneMedia', description: 'Veja se o painel, o banco de dados e as automações da OneMedia estão funcionando agora.' },
  { path: '/signup', index: false, title: 'Criar conta | OneMedia' },
  { path: '/landing-mobile', index: false },
  { path: '/login', index: false, title: 'Entrar | OneMedia' },
  { path: '/forgot-password', index: false, title: 'Esqueci a senha | OneMedia' },
  { path: '/reset-password', index: false, title: 'Redefinir senha | OneMedia' },
  { path: '/verify-email', index: false, title: 'Verificar e-mail | OneMedia' },
  { path: '/oauth-callback', index: false },
  { path: '/dashboard', index: false },
  { path: '/admin', index: false },
  { path: '/admin/dashboard', index: false },
  { path: '/admin/materias/nova', index: false },
];

// Páginas do painel (/app/<página>). Só precisam abrir com 200; nunca indexar.
const APP_PAGES = [
  'home', 'dashboard', 'inventory', 'clients', 'products', 'proposals', 'campaigns',
  'reservations', 'financial', 'messages', 'activities', 'mediakit', 'mediamap',
  'promotions', 'marketplace-inquiries', 'marketplace-management', 'settings',
  'superadmin', 'dooh',
];

const ROBOTS_DISALLOW = [
  '/app', '/admin', '/p/', '/mapa/', '/mk', '/menu/dono', '/menu/carrinho',
  '/menu/checkout', '/menu/enviado', '/menu/acompanhar', '/menu/proposta',
  '/marketplace/entrar', '/marketplace/cadastro', '/marketplace/solicitacoes',
  '/marketplace/mensagens', '/marketplace/perfil', '/marketplace/selecao',
  '/marketplace/verificar-email', '/marketplace/esqueci-senha',
  '/marketplace/redefinir-senha', '/login', '/signup', '/forgot-password', '/reset-password',
  '/verify-email', '/oauth-callback', '/dashboard',
];

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const escapeXml = escapeHtml;

const clip = (value, max) => {
  const text = String(value ?? '').replace(/\s+/g, ' ').trim();
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};

const MARKER_START = '<!-- prerender:head:start -->';
const MARKER_END = '<!-- prerender:head:end -->';

// O GitHub Pages serve /rota/index.html em /rota/ e redireciona /rota para lá
// (301). Por isso a URL canônica e o sitemap usam a barra no fim.
const publicUrl = (path) => `${SITE_URL}${path === '/' ? '/' : `${path.replace(/\/+$/, '')}/`}`;

function buildHead({ path, canonicalPath, title, description, image, index }) {
  const url = publicUrl(canonicalPath || path);
  const t = escapeHtml(title || `${SITE_NAME} | Gestão de mídia OOH e DOOH`);
  const d = escapeHtml(clip(description || DEFAULT_DESCRIPTION, 300));
  const img = escapeHtml(image || DEFAULT_IMAGE);
  return [
    MARKER_START,
    `<title>${t}</title>`,
    `<meta name="description" content="${d}" />`,
    `<meta name="robots" content="${index ? 'index, follow' : 'noindex, follow'}" />`,
    `<link rel="canonical" href="${escapeHtml(url)}" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:locale" content="pt_BR" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:title" content="${t}" />`,
    `<meta property="og:description" content="${d}" />`,
    `<meta property="og:url" content="${escapeHtml(url)}" />`,
    `<meta property="og:image" content="${img}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${t}" />`,
    `<meta name="twitter:description" content="${d}" />`,
    `<meta name="twitter:image" content="${img}" />`,
    MARKER_END,
  ].join('\n    ');
}

function applyHead(template, head) {
  const start = template.indexOf(MARKER_START);
  const end = template.indexOf(MARKER_END);
  if (start === -1 || end === -1) {
    throw new Error('dist/index.html sem os marcadores prerender:head (veja index.html).');
  }
  return template.slice(0, start) + head + template.slice(end + MARKER_END.length);
}

async function writeRoute(template, page) {
  const html = applyHead(template, buildHead(page));
  const clean = page.path.replace(/^\/+|\/+$/g, '');
  const target = clean ? join(DIST, clean, 'index.html') : join(DIST, 'index.html');
  await mkdir(dirname(target), { recursive: true });
  await writeFile(target, html, 'utf8');
}

function absoluteMediaUrl(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  if (/^https:\/\//i.test(raw)) return raw;
  if (raw.startsWith('/') && API_URL) {
    const apiOrigin = new URL(API_URL).origin;
    return `${apiOrigin}${raw}`;
  }
  return '';
}

const PRICE_CYCLE = { MONTHLY: 'por mês', BIWEEKLY: 'por bissemana', WEEKLY: 'por semana', DAILY: 'por dia' };

function describePoint(point) {
  const parts = [];
  if (point.shortDescription) parts.push(point.shortDescription);
  const where = [point.location?.district, point.location?.city, point.location?.state].filter(Boolean).join(', ');
  if (!point.shortDescription && where) parts.push(`${point.type === 'DOOH' ? 'Mídia digital' : 'Mídia exterior'} em ${where}.`);
  const amount = Number(point.price?.amount);
  if (Number.isFinite(amount) && amount > 0) {
    const brl = amount.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    parts.push(`${point.price?.label || 'A partir de'} ${brl} ${PRICE_CYCLE[point.price?.cycle] || ''}`.trim() + '.');
  }
  return parts.join(' ');
}

// Igual a src/lib/marketplaceCities.ts (citySlug).
function citySlug(city) {
  return String(city || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function fetchJson(url) {
  const res = await fetch(url, { headers: { accept: 'application/json', 'user-agent': 'onemedia-prerender/1' } });
  if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
  return res.json();
}

async function fetchMarketplacePoints() {
  if (!FETCH_POINTS || MAX_POINTS === 0) return [];
  const points = [];
  for (let page = 1; page <= Math.ceil(MAX_POINTS / PAGE_SIZE); page += 1) {
    const data = await fetchJson(`${API_URL}/public/marketplace/points?page=${page}&pageSize=${PAGE_SIZE}&sort=featured`);
    const items = Array.isArray(data?.items) ? data.items : [];
    for (const item of items) {
      if (item && typeof item.slug === 'string' && /^[a-z0-9-]{1,160}$/i.test(item.slug)) points.push(item);
    }
    if (!data?.pagination?.hasNextPage || items.length === 0) break;
    // Respeita o limite de leitura pública do catálogo.
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  return points.slice(0, MAX_POINTS);
}

async function main() {
  const indexPath = join(DIST, 'index.html');
  if (!existsSync(indexPath)) throw new Error('dist/index.html não encontrado. Rode npm run build antes.');
  const template = await readFile(indexPath, 'utf8');

  const sitemap = [];
  const today = new Date().toISOString().slice(0, 10);

  for (const route of STATIC_ROUTES) {
    await writeRoute(template, route);
    if (route.index && !route.canonicalPath) sitemap.push({ loc: publicUrl(route.path), lastmod: today });
  }

  for (const page of APP_PAGES) {
    await writeRoute(template, { path: `/app/${page}`, index: false, title: `${SITE_NAME}` });
  }
  await writeRoute(template, { path: '/app', index: false, title: `${SITE_NAME}` });

  let pointsCount = 0;
  try {
    const points = await fetchMarketplacePoints();
    for (const point of points) {
      const where = [point.location?.city, point.location?.state].filter(Boolean).join(' - ');
      await writeRoute(template, {
        path: `/pontos/${point.slug}`,
        index: true,
        title: `${clip(point.name, 70)}${where ? ` em ${where}` : ''} | OneMedia`,
        description: describePoint(point),
        image: absoluteMediaUrl(point.cover?.url) || DEFAULT_IMAGE,
      });
      sitemap.push({ loc: publicUrl(`/pontos/${encodeURIComponent(point.slug)}`), lastmod: today });
      pointsCount += 1;
    }
  } catch (error) {
    // Não derruba o deploy: as páginas de ponto continuam abrindo pelo 404.html.
    console.warn(`[prerender] pontos do marketplace não gerados: ${error?.message || error}`);
  }

  // Onda 6: vitrine de cada exibidor (/exibidor/:id). O id vem do detalhe do ponto.
  let partnersCount = 0;
  try {
    const seen = new Map();
    for (const point of (await fetchMarketplacePoints()).slice(0, 300)) {
      const detail = await fetchJson(`${API_URL}/public/marketplace/points/${encodeURIComponent(point.slug)}`);
      const partner = detail?.partner;
      if (partner && /^[0-9a-f-]{36}$/i.test(String(partner.id)) && !seen.has(partner.id)) seen.set(partner.id, partner);
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    for (const partner of seen.values()) {
      const path = `/exibidor/${String(partner.id).toLowerCase()}`;
      await writeRoute(template, {
        path,
        index: true,
        title: `Pontos de mídia de ${clip(partner.name, 60)} | OneMedia`,
        description: `Veja os outdoors, painéis de LED e pontos de mídia exterior de ${clip(partner.name, 60)}, com mapa, preço e disponibilidade. Peça vários pontos de uma vez.`,
        image: absoluteMediaUrl(partner.logoUrl) || DEFAULT_IMAGE,
      });
      sitemap.push({ loc: publicUrl(path), lastmod: today });
      partnersCount += 1;
    }
  } catch (error) {
    console.warn(`[prerender] vitrines de exibidor não geradas: ${error?.message || error}`);
  }

  let citiesCount = 0;
  try {
    const home = await fetchJson(`${API_URL}/public/marketplace/home`);
    const list = Array.isArray(home?.filters?.citiesByState) ? home.filters.citiesByState : [];
    for (const entry of list) {
      const state = String(entry?.state || '').toUpperCase();
      if (!/^[A-Z]{2}$/.test(state)) continue;
      for (const city of Array.isArray(entry.cities) ? entry.cities : []) {
        const slug = citySlug(city);
        if (!slug || slug.length > 80) continue;
        const path = `/cidades/${state.toLowerCase()}/${slug}`;
        await writeRoute(template, {
          path,
          index: true,
          title: `Outdoor e mídia exterior em ${clip(city, 60)} - ${state} | OneMedia`,
          description: `Veja outdoors, painéis de LED e outros pontos de mídia exterior em ${clip(city, 60)} - ${state}, com fotos, mapa, preço e disponibilidade. Peça sua proposta direto ao exibidor.`,
          image: DEFAULT_IMAGE,
        });
        sitemap.push({ loc: publicUrl(path), lastmod: today });
        citiesCount += 1;
      }
    }
  } catch (error) {
    console.warn(`[prerender] páginas de cidade não geradas: ${error?.message || error}`);
  }

  const sitemapXml = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...sitemap.map((u) => `  <url><loc>${escapeXml(u.loc)}</loc><lastmod>${u.lastmod}</lastmod></url>`),
    '</urlset>',
    '',
  ].join('\n');
  await writeFile(join(DIST, 'sitemap.xml'), sitemapXml, 'utf8');

  const robots = [
    'User-agent: *',
    'Allow: /',
    ...ROBOTS_DISALLOW.map((p) => `Disallow: ${p}`),
    '',
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n');
  await writeFile(join(DIST, 'robots.txt'), robots, 'utf8');

  console.log(
    `[prerender] ${STATIC_ROUTES.length} rotas públicas, ${APP_PAGES.length + 1} rotas do painel, ${pointsCount} pontos do marketplace, ${citiesCount} cidades, ${partnersCount} exibidores; sitemap com ${sitemap.length} URLs.`,
  );
}

main().catch((error) => {
  console.error(`[prerender] falhou: ${error?.message || error}`);
  process.exit(1);
});
