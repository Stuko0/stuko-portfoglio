#!/usr/bin/env node
// Reproducible read-only audit of stuko.dev.
// Usage: node scripts/audit-site.mjs [--local dist]
//   --local dist: read generated HTML from dist/ instead of fetching the site.
// Exits 1 when a blocking regression is found.

import fs from 'node:fs';
import path from 'node:path';

const local = process.argv.includes('--local');
const dist = local ? (process.argv[process.argv.indexOf('--local') + 1] || 'dist') : null;

const ROUTES = ['/', '/en/', '/es/'];
const SITEMAP_URLS = [
  '/', '/en/', '/es/', '/robots.txt', '/sitemap.xml',
  '/images/og-preview.png', '/llms.txt',
];

const ES_UNTRANSLATED = [
  'Building Systems That Think', 'Fast at Scale',
  'AI Systems Engineer with ~4 years', 'Featured Works',
  'The Royal Deck', 'What I Build',
  'Shipping production systems for finance', 'Awards & Certifications',
  'Contact For', 'By Royal Decree', 'Your Email', 'Your Phone',
  'Get Started', 'Custom Quote', 'Book A Call',
  'Ask me directly', 'Do you have any other questions?',
  'Redirecting to the English site.', 'Tell me about your project',
];

function readLocal(route) {
  const map = { '/': 'index.html', '/en/': 'en/index.html', '/es/': 'es/index.html' };
  const file = path.join(dist, map[route] || route.replace(/^\//, ''));
  if (!fs.existsSync(file)) return { status: 404, body: '' };
  return { status: 200, body: fs.readFileSync(file, 'utf8') };
}

async function get(route) {
  if (local) return readLocal(route);
  try {
    const res = await fetch('https://stuko.dev' + route, {
      headers: { 'User-Agent': 'Mozilla/5.0 stuko-audit/1.0' },
      redirect: 'manual',
    });
    return { status: res.status, body: await res.text() };
  } catch (e) {
    return { status: 0, body: '', error: String(e) };
  }
}

function match(html, re) { return (html.match(re) || [])[1] || ''; }
function all(html, re) {
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  return [...html.matchAll(g)].map(m => m[1]);
}
function plain(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ');
}

const report = { mode: local ? 'local' : 'remote', routes: {}, checks: [], untranslatedEs: [], issues: [] };
const check = (name, ok, evidence) => {
  report.checks.push({ name, ok, evidence });
  if (!ok) report.issues.push(name + ': ' + evidence);
};

for (const route of ROUTES) {
  const { status, body } = await get(route);
  const h1 = match(body, /<h1[^>]*>([\s\S]*?)<\/h1>/i).replace(/<[^>]+>/g, ' ').trim();
  const r = {
    status,
    title: match(body, /<title[^>]*>([^<]*)<\/title>/i),
    h1,
    description: match(body, /<meta\s+name="description"\s+content="([^"]*)"/i),
    robots: match(body, /<meta\s+name="robots"\s+content="([^"]*)"/i),
    canonical: match(body, /<link\s+rel="canonical"\s+href="([^"]*)"/i),
    hreflang: all(body, /<link\s+rel="alternate"\s+hreflang="([^"]*)"/i),
    ogUrl: match(body, /<meta\s+property="og:url"\s+content="([^"]*)"/i),
    ogImage: match(body, /<meta\s+property="og:image"\s+content="([^"]*)"/i),
    twitterCard: match(body, /<meta\s+name="twitter:card"\s+content="([^"]*)"/i),
    jsonLd: all(body, /<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/i),
    contactAnchors: (body.match(/href="#contact"/g) || []).length - (body.match(/class="scroll-to"[^>]*href="#contact"/g) || []).length,
    counters: all(body, /class="counter-value[^"]*"[^>]*>([^<]*)</i),
    bytes: body.length,
  };
  report.routes[route] = r;
  check(route + ' status 200', status === 200, String(status));
  check(route + ' canonical', !!r.canonical, r.canonical);
  check(route + ' og:image', !!r.ogImage, r.ogImage);
  if (r.jsonLd.length) {
    try { JSON.parse(r.jsonLd.join('\n')); check(route + ' JSON-LD valid', true, ''); }
    catch (e) { check(route + ' JSON-LD valid', false, String(e)); }
  }
}

check('root robots noindex', /noindex/.test(report.routes['/']?.robots || ''), report.routes['/']?.robots);
check('locale robots index', /index/.test(report.routes['/en/']?.robots || ''), report.routes['/en/']?.robots);
check('hreflang en/es/x-default', ['en', 'es', 'x-default'].every(h => (report.routes['/en/']?.hreflang || []).includes(h)), (report.routes['/en/']?.hreflang || []).join(','));
check('no CTA #contact anchors in en', report.routes['/en/']?.contactAnchors === 0, String(report.routes['/en/']?.contactAnchors));
check('no CTA #contact anchors in es', report.routes['/es/']?.contactAnchors === 0, String(report.routes['/es/']?.contactAnchors));
check('counters render final values', (report.routes['/en/']?.counters || []).includes('4') && (report.routes['/en/']?.counters || []).includes('50'), (report.routes['/en/']?.counters || []).join(','));

const esText = plain((await get('/es/')).body);
report.untranslatedEs = ES_UNTRANSLATED.filter(s => esText.includes(s));
check('/es/ fully translated', report.untranslatedEs.length === 0, report.untranslatedEs.join(' | '));

if (!local) {
  const sitemap = (await get('/sitemap.xml')).body;
  report.sitemap = {
    urls: all(sitemap, /<loc>([^<]*)<\/loc>/),
    hasLastmod: /<lastmod>/.test(sitemap),
    hreflangPairs: (sitemap.match(/xhtml:link/g) || []).length,
  };
  check('sitemap has work pages', report.sitemap.urls.some(u => /\/work\//.test(u)), String(report.sitemap.urls.length));
  check('sitemap has notes pages', report.sitemap.urls.some(u => /\/notes/.test(u)), String(report.sitemap.urls.length));
  for (const route of SITEMAP_URLS) {
    const res = await fetch('https://stuko.dev' + route, { method: 'HEAD' });
    check('resource ' + route, res.status === 200, String(res.status));
  }
}

report.ok = report.issues.length === 0;
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 1);
