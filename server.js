'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const pub = require('./routes/public');
const admin = require('./routes/admin');
const { db, getSetting } = require('./lib/db');
const { esc } = require('./lib/util');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(ROOT, 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

const SITE_URL = process.env.SITE_URL || 'https://www.agenciabragancapa.com.br';

function xmlEscape(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildSitemap() {
  const urls = [
    { loc: '/', changefreq: 'hourly', priority: '1.0' },
    { loc: '/galeria', changefreq: 'weekly', priority: '0.5' },
    { loc: '/videos', changefreq: 'weekly', priority: '0.5' },
    { loc: '/anuncie', changefreq: 'weekly', priority: '0.6' },
  ];
  try {
    for (const c of db.prepare('SELECT slug FROM categories ORDER BY position, name').all()) {
      urls.push({ loc: `/editoria/${c.slug}`, changefreq: 'daily', priority: '0.7' });
    }
    for (const n of db.prepare('SELECT slug, updated_at FROM news WHERE published = 1 ORDER BY created_at DESC').all()) {
      const lastmod = n.updated_at ? new Date(String(n.updated_at).replace(' ', 'T')).toISOString().slice(0, 10) : '';
      urls.push({ loc: `/noticia/${n.slug}`, changefreq: 'weekly', priority: '0.8', lastmod });
    }
  } catch (err) {
    console.error('[sitemap]', err.message);
  }
  const entries = urls.map((u) =>
    `  <url><loc>${xmlEscape(SITE_URL + u.loc)}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`
  ).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, headers);
  res.end(body);
}

function sendHtml(res, status, html) {
  send(res, status, html, { 'Content-Type': 'text/html; charset=utf-8', 'X-Content-Type-Options': 'nosniff' });
}

function serveStatic(res, baseDir, relPath, cacheable = true) {
  const safe = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  const full = path.join(baseDir, safe);
  if (!full.startsWith(baseDir)) return send(res, 403, 'Forbidden');
  let stat;
  try {
    stat = fs.statSync(full);
  } catch {
    return false;
  }
  if (!stat.isFile()) return false;
  const ext = path.extname(full).toLowerCase();
  res.writeHead(200, {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Content-Length': stat.size,
    'Cache-Control': cacheable ? 'public, max-age=3600' : 'no-cache',
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(full).pipe(res);
  return true;
}

const server = http.createServer(async (req, res) => {
  let url;
  try {
    url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  } catch {
    return send(res, 400, 'Bad Request');
  }
  const pathname = decodeURIComponent(url.pathname);

  try {
    if (req.method !== 'GET' && req.method !== 'POST') {
      return send(res, 405, 'Method Not Allowed', { Allow: 'GET, POST' });
    }

    if (pathname.startsWith('/css/') || pathname.startsWith('/js/') || pathname.startsWith('/img/')) {
      if (serveStatic(res, PUBLIC_DIR, pathname.slice(1))) return;
      return send(res, 404, 'Not Found');
    }
    if (pathname.startsWith('/uploads/')) {
      if (serveStatic(res, UPLOADS_DIR, pathname.slice('/uploads/'.length))) return;
      return send(res, 404, 'Not Found');
    }
    if (pathname === '/favicon.ico') {
      if (serveStatic(res, path.join(PUBLIC_DIR, 'img'), 'favicon.svg')) return;
      return send(res, 404, 'Not Found');
    }
    if (pathname === '/robots.txt') {
      const body = [
        'User-agent: *',
        'Allow: /',
        'Disallow: /admin',
        '',
        `Sitemap: ${SITE_URL}/sitemap.xml`,
        '',
      ].join('\n');
      return send(res, 200, body, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' });
    }
    if (pathname === '/sitemap.xml') {
      return send(res, 200, buildSitemap(), { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=1800' });
    }

    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
      return await handleAdmin(req, res, pathname, url);
    }

    if (req.method === 'POST') return send(res, 405, 'Method Not Allowed');

    if (pathname === '/' || pathname === '') return sendHtml(res, 200, pub.home());
    if (pathname === '/galeria') {
      const page = pub.gallery();
      return sendHtml(res, page.status, page.html);
    }
    if (pathname === '/videos') {
      const page = pub.videos();
      return sendHtml(res, page.status, page.html);
    }
    if (pathname === '/anuncie') {
      const page = pub.anuncie();
      return sendHtml(res, page.status, page.html);
    }
    if (pathname === '/buscar') {
      const page = pub.search(url.searchParams.get('q'));
      return sendHtml(res, page.status, page.html);
    }
    if (pathname.startsWith('/noticia/')) {
      const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
      const origin = `${proto}://${req.headers.host || 'localhost'}`;
      const page = pub.article(pathname.slice('/noticia/'.length), origin);
      return sendHtml(res, page.status, page.html);
    }
    if (pathname.startsWith('/editoria/')) {
      const page = pub.categoryPage(pathname.slice('/editoria/'.length));
      return sendHtml(res, page.status, page.html);
    }

    const page = pub.notFound();
    return sendHtml(res, 404, page.html);
  } catch (err) {
    console.error(`[erro] ${req.method} ${pathname}:`, err);
    if (!res.headersSent) {
      const page = pub.notFound();
      return sendHtml(res, 500, page.html.replace('404', 'Erro interno'));
    }
    res.end();
  }
});

async function handleAdmin(req, res, pathname, url) {
  if (pathname === '/admin/login' && req.method === 'POST') return admin.login(req, res);
  if (pathname === '/admin/logout' && req.method === 'POST') return admin.logout(req, res, [], url);

  const map = {
    '^/admin$': { h: 'dashboard', m: 'GET' },
    '^/admin/noticias$': { h: ['newsList', 'newsCreate'], m: ['GET', 'POST'] },
    '^/admin/noticias/nova$': { h: 'newsNew', m: 'GET' },
    '^/admin/noticias/(\\d+)/editar$': { h: ['newsEdit', 'newsUpdate'], m: ['GET', 'POST'] },
    '^/admin/noticias/(\\d+)/divulgar$': { h: 'divulgacao', m: 'GET' },
    '^/admin/noticias/(\\d+)/excluir$': { h: 'newsDelete', m: 'POST' },
    '^/admin/editorias$': { h: ['categoriesList', 'categoriesCreate'], m: ['GET', 'POST'] },
    '^/admin/editorias/(\\d+)/excluir$': { h: 'categoriesDelete', m: 'POST' },
    '^/admin/patrocinadores$': { h: ['sponsorsList', 'sponsorsCreate'], m: ['GET', 'POST'] },
    '^/admin/patrocinadores/(\\d+)/editar$': { h: ['sponsorEdit', 'sponsorUpdate'], m: ['GET', 'POST'] },
    '^/admin/patrocinadores/(\\d+)/excluir$': { h: 'sponsorDelete', m: 'POST' },
    '^/admin/galeria$': { h: ['galleryList', 'galleryCreate'], m: ['GET', 'POST'] },
    '^/admin/galeria/(\\d+)/excluir$': { h: 'galleryDelete', m: 'POST' },
    '^/admin/videos$': { h: ['videosList', 'videosCreate'], m: ['GET', 'POST'] },
    '^/admin/videos/(\\d+)/excluir$': { h: 'videosDelete', m: 'POST' },
    '^/admin/radio$': { h: ['radioPage', 'radioSave'], m: ['GET', 'POST'] },
    '^/admin/config$': { h: ['settingsPage', 'settingsSave'], m: ['GET', 'POST'] },
    '^/admin/config/backup$': { h: 'backupDownload', m: 'GET' },
    '^/admin/config/senha$': { h: 'passwordChange', m: 'POST' },
  };

  for (const [pattern, route] of Object.entries(map)) {
    const match = new RegExp(`^${pattern}$`).exec(pathname);
    if (!match) continue;
    const methods = Array.isArray(route.m) ? route.m : [route.m];
    const idx = methods.indexOf(req.method);
    if (idx === -1) return send(res, 405, 'Method Not Allowed', { Allow: methods.join(', ') });
    const handlerName = Array.isArray(route.h) ? route.h[idx] : route.h;
    const params = match.slice(1);
    return await admin[handlerName](req, res, params, url);
  }

  const page = pub.notFound();
  return sendHtml(res, 404, page.html);
}

server.listen(PORT, HOST, () => {
  console.log(`✅ Portal Premium no ar: http://localhost:${PORT}`);
  console.log(`   Painel administrativo:    http://localhost:${PORT}/admin`);
});
