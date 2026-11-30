'use strict';

const fs = require('node:fs');
const path = require('node:path');

const { db, hashPassword, verifyPassword, getSetting, setSetting, slugify, uniqueSlug } = require('../lib/db');
const { getCategories } = require('./public');
const {
  esc, createSession, getSession, destroySession, sessionCookie, clearCookie,
  readBody, parseUrlEncoded, parseMultipart, saveUpload, youtubeId, videoEmbed, uploadProblem, buildZip,
} = require('../lib/util');
const av = require('../lib/admin-views');

const UPLOADS_DIR = process.env.UPLOADS_DIR || path.join(__dirname, '..', 'uploads');
if (!fs.existsSync(UPLOADS_DIR)) fs.mkdirSync(UPLOADS_DIR, { recursive: true });

function savePhotos(raw) {
  const list = raw === undefined ? [] : (Array.isArray(raw) ? raw : [raw]);
  const out = [];
  for (const f of list) {
    const saved = saveUpload(f, UPLOADS_DIR);
    if (saved) out.push(saved);
  }
  return out;
}

const flashStore = new Map();
function setFlash(token, type, message) {
  flashStore.set(token, { type, message });
  setTimeout(() => flashStore.delete(token), 75000).unref?.();
}
function takeFlash(token) {
  const f = flashStore.get(token);
  flashStore.delete(token);
  return f;
}

function ctx(req) {
  const session = getSession(req);
  if (!session) return null;
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(session.username);
  if (!user) return null;
  return { session, user, csrf: session.csrf };
}

async function parsePost(req) {
  const parsed = await readBody(req);
  const ct = req.headers['content-type'] || '';
  if (ct.includes('multipart')) return parseMultipart(parsed, ct);
  return { fields: parseUrlEncoded(parsed), files: [] };
}

function requireAuth(handler) {
  return async (req, res, params, url) => {
    const c = ctx(req);
    if (!c) {
      let s = getSession(req);
      let setCookie = null;
      if (!s) {
        const token = createSession('anon');
        s = getSession({ headers: { cookie: `abp_session=${token}` } });
        setCookie = sessionCookie(token);
      }
      const headers = { 'Content-Type': 'text/html; charset=utf-8' };
      if (setCookie) headers['Set-Cookie'] = setCookie;
      res.writeHead(200, headers);
      res.end(av.loginPage(s.csrf, null));
      return;
    }
    if (req.method === 'POST') {
      const data = await parsePost(req);
      if (data.fields._csrf !== c.csrf) {
        res.writeHead(403, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(av.loginPage(c.csrf, 'Sessão expirada ou formulário inválido. Faça login novamente.'));
        return;
      }
      req.__body = data;
    }
    return handler(req, res, params, url, c);
  };
}

function redirect(res, location, flash) {
  if (flash) setFlash(flash.token, flash.type, flash.message);
  const headers = { Location: location };
  if (flash) headers['Set-Cookie'] = `abp_flash=${flash.token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=80`;
  res.writeHead(303, headers);
  res.end();
}

function readFlash(req) {
  const cookie = req.headers.cookie || '';
  const match = cookie.split(/;\s*/).find((c) => c.startsWith('abp_flash='));
  if (!match) return null;
  return takeFlash(match.slice('abp_flash='.length));
}

function sanitizeContent(html) {
  return String(html || '')
    .replace(/<\s*(script|style|iframe|object|embed|form|link|meta)[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, '')
    .replace(/<\s*(script|style|iframe|object|embed|form|link|meta)[^>]*\/?\s*>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|src)\s*=\s*("|')\s*javascript:[^"']*\2/gi, '$1="#"');
}

const handlers = {
  loginPage(req, res) {
    let session = getSession(req);
    let setCookie = null;
    if (!session) {
      const token = createSession('anon');
      session = getSession({ headers: { cookie: `abp_session=${token}` } });
      setCookie = sessionCookie(token);
    }
    const headers = { 'Content-Type': 'text/html; charset=utf-8' };
    if (setCookie) headers['Set-Cookie'] = setCookie;
    res.writeHead(200, headers);
    res.end(av.loginPage(session.csrf, null));
  },

  async login(req, res) {
    const data = await parsePost(req);
    const body = data.fields;
    const session = getSession(req);
    const invalid = () => {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(av.loginPage(session ? session.csrf : '', 'Usuário ou senha inválidos.'));
    };
    if (!session || body._csrf !== session.csrf) return invalid();
    const user = db.prepare('SELECT * FROM users WHERE username = ?').get(String(body.username || '').trim());
    if (!user || !verifyPassword(String(body.password || ''), user.password_hash)) return invalid();
    const token = createSession(user.username);
    res.writeHead(303, { Location: '/admin', 'Set-Cookie': sessionCookie(token) });
    res.end();
  },

  logout(req, res, params, url, c) {
    destroySession(req);
    res.writeHead(303, { Location: '/admin', 'Set-Cookie': clearCookie() });
    res.end();
  },

  dashboard(req, res, params, url, c) {
    const stats = {
      news: db.prepare('SELECT COUNT(*) AS c FROM news WHERE published = 1').get().c,
      drafts: db.prepare('SELECT COUNT(*) AS c FROM news WHERE published = 0').get().c,
      sponsors: db.prepare('SELECT COUNT(*) AS c FROM sponsors').get().c,
      photos: db.prepare('SELECT COUNT(*) AS c FROM gallery').get().c,
      videos: db.prepare('SELECT COUNT(*) AS c FROM videos').get().c,
      views: db.prepare('SELECT COALESCE(SUM(views), 0) AS v FROM news').get().v,
    };
    const recent = db.prepare(`
      SELECT n.*, c.name AS category_name FROM news n
      LEFT JOIN categories c ON c.id = n.category_id
      ORDER BY n.created_at DESC LIMIT 8
    `).all();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(av.dashboard(stats, recent, c.csrf));
  },

  newsList(req, res) {
    const c = ctx(req);
    const items = db.prepare(`
      SELECT n.*, c.name AS category_name FROM news n
      LEFT JOIN categories c ON c.id = n.category_id
      ORDER BY n.created_at DESC
    `).all();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(av.newsList(items, c.csrf));
  },

  newsNew(req, res) {
    const c = ctx(req);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(av.newsForm({ category_id: null, published: 1, featured: 0, author: 'Redação' }, getCategories(), c.csrf));
  },

  async newsCreate(req, res) {
    const c = ctx(req);
    const { fields, files } = req.__body;
    const title = String(fields.title || '').trim();
    const content = sanitizeContent(fields.content || '');
    if (!title || !content) return redirect(res, '/admin/noticias', { token: c.session.token, type: 'error', message: 'Título e conteúdo são obrigatórios.' });
    let image = '';
    if (files.image) {
      const cProblem = uploadProblem(files.image);
      if (cProblem) return redirect(res, '/admin/noticias/nova', { token: c.session.token, type: 'error', message: cProblem });
      image = saveUpload(files.image, UPLOADS_DIR) || '';
    }
    const rawVideo = String(fields.video_url || '').trim();
    if (rawVideo && !videoEmbed(rawVideo)) {
      return redirect(res, '/admin/noticias/nova', { token: c.session.token, type: 'error', message: 'Link de vídeo não reconhecido. Use um link do YouTube, Vimeo, Facebook, TikTok ou Google Drive.' });
    }
    const video_url = rawVideo && videoEmbed(rawVideo) ? rawVideo : '';
    const badPhoto = (Array.isArray(files.photos) ? files.photos : files.photos ? [files.photos] : [])
      .map((f) => uploadProblem(f)).find(Boolean);
    if (badPhoto) return redirect(res, '/admin/noticias/nova', { token: c.session.token, type: 'error', message: badPhoto });
    const photos = savePhotos(files.photos);
    const slug = uniqueSlug('news', slugify(title));
    db.prepare(`
      INSERT INTO news (category_id, title, slug, subtitle, content, image, video_url, photos, author, published, featured)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      fields.category_id ? Number(fields.category_id) : null,
      title, slug,
      String(fields.subtitle || '').trim(),
      content, image, video_url, JSON.stringify(photos),
      String(fields.author || 'Redação').trim() || 'Redação',
      fields.published === '1' ? 1 : 0,
      fields.featured === '1' ? 1 : 0
    );
    redirect(res, '/admin/noticias', { token: c.session.token, type: 'ok', message: 'Notícia publicada com sucesso!' });
  },

  divulgacao(req, res, params) {
    const c = ctx(req);
    const item = db.prepare(`
      SELECT n.*, c.name AS category_name FROM news n
      LEFT JOIN categories c ON c.id = n.category_id
      WHERE n.id = ?
    `).get(Number(params[0]));
    if (!item) return redirect(res, '/admin/noticias', { token: c.session.token, type: 'error', message: 'Notícia não encontrada.' });
    const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0].trim();
    const origin = `${proto}://${req.headers.host || 'localhost'}`;
    const url = `${origin}/noticia/${item.slug}`;
    const siteName = getSetting('site_name') || 'Portal Premium';
    const hashtags = `#Notícias #${siteName.replace(/[^\p{L}\p{N}]/gu, '')}`;
    const parts = [`📢 ${item.title}`];
    if (item.subtitle) parts.push(item.subtitle);
    const excerpt = String(item.content || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 180);
    if (excerpt) parts.push(excerpt + (String(item.content).replace(/<[^>]+>/g, ' ').length > 180 ? '…' : ''));
    parts.push(`🔗 ${url}`);
    parts.push(hashtags);
    const caption = parts.filter(Boolean).join('\n\n');
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(av.divulgacaoPage(item, { url, caption, origin }, c.csrf));
  },

  newsEdit(req, res, params) {
    const c = ctx(req);
    const item = db.prepare('SELECT * FROM news WHERE id = ?').get(Number(params[0]));
    if (!item) return redirect(res, '/admin/noticias', { token: c.session.token, type: 'error', message: 'Notícia não encontrada.' });
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(av.newsForm(item, getCategories(), c.csrf));
  },

  async newsUpdate(req, res, params) {
    const c = ctx(req);
    const id = Number(params[0]);
    const existing = db.prepare('SELECT * FROM news WHERE id = ?').get(id);
    if (!existing) return redirect(res, '/admin/noticias', { token: c.session.token, type: 'error', message: 'Notícia não encontrada.' });
    const { fields, files } = req.__body;
    const title = String(fields.title || '').trim();
    if (!title) return redirect(res, `/admin/noticias/${id}/editar`, { token: c.session.token, type: 'error', message: 'O título é obrigatório.' });
    let image = existing.image;
    if (files.image) {
      const cProblem = uploadProblem(files.image);
      if (cProblem) return redirect(res, `/admin/noticias/${id}/editar`, { token: c.session.token, type: 'error', message: cProblem });
      image = saveUpload(files.image, UPLOADS_DIR);
    }
    const hasVideoField = Object.prototype.hasOwnProperty.call(fields, 'video_url');
    const rawVideo = hasVideoField ? String(fields.video_url || '').trim() : String(existing.video_url || '').trim();
    if (hasVideoField && rawVideo && !videoEmbed(rawVideo)) {
      return redirect(res, `/admin/noticias/${id}/editar`, { token: c.session.token, type: 'error', message: 'Link de vídeo não reconhecido. Use um link do YouTube, Vimeo, Facebook, TikTok ou Google Drive.' });
    }
    const video_url = !hasVideoField || videoEmbed(rawVideo) ? rawVideo : '';
    let photos = [];
    try { photos = JSON.parse(existing.photos || '[]'); } catch { photos = []; }
    if (!Array.isArray(photos)) photos = [];
    if (fields.remove_photo !== undefined) {
      const rm = (Array.isArray(fields.remove_photo) ? fields.remove_photo : [fields.remove_photo])
        .map((x) => Number(x)).filter((n) => Number.isInteger(n));
      photos = photos.filter((_, i) => !rm.includes(i));
    }
    const badPhoto2 = (Array.isArray(files.photos) ? files.photos : files.photos ? [files.photos] : [])
      .map((f) => uploadProblem(f)).find(Boolean);
    if (badPhoto2) return redirect(res, `/admin/noticias/${id}/editar`, { token: c.session.token, type: 'error', message: badPhoto2 });
    photos = photos.concat(savePhotos(files.photos));
    const slug = fields.slug ? uniqueSlug('news', slugify(fields.slug), id) : uniqueSlug('news', slugify(title), id);
    db.prepare(`
      UPDATE news SET category_id = ?, title = ?, slug = ?, subtitle = ?, content = ?, image = ?, video_url = ?, photos = ?, author = ?, published = ?, featured = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      fields.category_id ? Number(fields.category_id) : null,
      title, slug,
      String(fields.subtitle || '').trim(),
      sanitizeContent(fields.content || ''),
      image, video_url, JSON.stringify(photos),
      String(fields.author || 'Redação').trim() || 'Redação',
      fields.published === '1' ? 1 : 0,
      fields.featured === '1' ? 1 : 0,
      id
    );
    redirect(res, '/admin/noticias', { token: c.session.token, type: 'ok', message: 'Notícia atualizada!' });
  },

  newsDelete(req, res, params, url, c) {
    db.prepare('DELETE FROM news WHERE id = ?').run(Number(params[0]));
    redirect(res, '/admin/noticias', { token: c.session.token, type: 'ok', message: 'Notícia excluída.' });
  },

  categoriesList(req, res) {
    const c = ctx(req);
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(av.categoriesList(getCategories(), c.csrf));
  },

  async categoriesCreate(req, res) {
    const c = ctx(req);
    const fields = req.__body.fields;
    const name = String(fields.name || '').trim();
    if (!name) return redirect(res, '/admin/editorias', { token: c.session.token, type: 'error', message: 'Informe o nome da editoria.' });
    const slug = uniqueSlug('categories', slugify(name));
    db.prepare('INSERT INTO categories (name, slug, position) VALUES (?, ?, ?)').run(name, slug, Number(fields.position) || 99);
    redirect(res, '/admin/editorias', { token: c.session.token, type: 'ok', message: 'Editoria criada!' });
  },

  categoriesDelete(req, res, params, url, c) {
    db.prepare('DELETE FROM categories WHERE id = ?').run(Number(params[0]));
    redirect(res, '/admin/editorias', { token: c.session.token, type: 'ok', message: 'Editoria excluída.' });
  },

  sponsorsList(req, res) {
    const c = ctx(req);
    const items = db.prepare('SELECT * FROM sponsors ORDER BY position, id').all();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(av.sponsorsList(items, c.csrf));
  },

  async sponsorsCreate(req, res) {
    const c = ctx(req);
    const { fields, files } = req.__body;
    const name = String(fields.name || '').trim();
    if (!name) return redirect(res, '/admin/patrocinadores', { token: c.session.token, type: 'error', message: 'Informe o nome.' });
    let image = '';
    if (files.image) {
      image = saveUpload(files.image, UPLOADS_DIR) || '';
      if (!image) return redirect(res, '/admin/patrocinadores', { token: c.session.token, type: 'error', message: 'Imagem inválida ou muito grande (máx. 8 MB).' });
    }
    db.prepare('INSERT INTO sponsors (name, image, link, active, position) VALUES (?, ?, ?, ?, ?)').run(
      name, image, String(fields.link || '').trim(), fields.active === '1' ? 1 : 0, Number(fields.position) || 99
    );
    redirect(res, '/admin/patrocinadores', { token: c.session.token, type: 'ok', message: 'Patrocinador adicionado!' });
  },

  sponsorEdit(req, res, params) {
    const c = ctx(req);
    const item = db.prepare('SELECT * FROM sponsors WHERE id = ?').get(Number(params[0]));
    if (!item) return redirect(res, '/admin/patrocinadores', { token: c.session.token, type: 'error', message: 'Patrocinador não encontrado.' });
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(av.sponsorForm(item, c.csrf));
  },

  async sponsorUpdate(req, res, params) {
    const c = ctx(req);
    const id = Number(params[0]);
    const existing = db.prepare('SELECT * FROM sponsors WHERE id = ?').get(id);
    if (!existing) return redirect(res, '/admin/patrocinadores', { token: c.session.token, type: 'error', message: 'Patrocinador não encontrado.' });
    const { fields, files } = req.__body;
    let image = existing.image;
    if (files.image) {
      const uploaded = saveUpload(files.image, UPLOADS_DIR);
      if (!uploaded) return redirect(res, `/admin/patrocinadores/${id}/editar`, { token: c.session.token, type: 'error', message: 'Imagem inválida ou muito grande.' });
      image = uploaded;
    }
    db.prepare('UPDATE sponsors SET name = ?, image = ?, link = ?, active = ?, position = ? WHERE id = ?').run(
      String(fields.name || '').trim() || existing.name, image, String(fields.link || '').trim(),
      fields.active === '1' ? 1 : 0, Number(fields.position) || existing.position, id
    );
    redirect(res, '/admin/patrocinadores', { token: c.session.token, type: 'ok', message: 'Patrocinador atualizado!' });
  },

  sponsorDelete(req, res, params, url, c) {
    db.prepare('DELETE FROM sponsors WHERE id = ?').run(Number(params[0]));
    redirect(res, '/admin/patrocinadores', { token: c.session.token, type: 'ok', message: 'Patrocinador excluído.' });
  },

  galleryList(req, res) {
    const c = ctx(req);
    const items = db.prepare('SELECT * FROM gallery ORDER BY created_at DESC, id DESC').all();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(av.galleryList(items, c.csrf));
  },

  async galleryCreate(req, res) {
    const c = ctx(req);
    const { fields, files } = req.__body;
    if (!files.image) return redirect(res, '/admin/galeria', { token: c.session.token, type: 'error', message: 'Selecione um arquivo de imagem.' });
    const gProblem = uploadProblem(files.image);
    if (gProblem) return redirect(res, '/admin/galeria', { token: c.session.token, type: 'error', message: gProblem });
    const image = saveUpload(files.image, UPLOADS_DIR);
    if (!image) return redirect(res, '/admin/galeria', { token: c.session.token, type: 'error', message: 'Imagem inválida ou muito grande (máx. 15 MB).' });
    db.prepare('INSERT INTO gallery (title, image) VALUES (?, ?)').run(String(fields.title || '').trim(), image);
    redirect(res, '/admin/galeria', { token: c.session.token, type: 'ok', message: 'Foto enviada!' });
  },

  galleryDelete(req, res, params, url, c) {
    const id = Number(params[0]);
    const photo = db.prepare('SELECT image FROM gallery WHERE id = ?').get(id);
    if (photo && photo.image.startsWith('/uploads/')) {
      const file = path.join(UPLOADS_DIR, path.basename(photo.image));
      if (fs.existsSync(file)) fs.unlinkSync(file);
    }
    db.prepare('DELETE FROM gallery WHERE id = ?').run(id);
    redirect(res, '/admin/galeria', { token: c.session.token, type: 'ok', message: 'Foto excluída.' });
  },

  backupDownload(req, res, params, url, c) {
    const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
    const entries = [];
    try { db.exec('PRAGMA wal_checkpoint(FULL);'); } catch {}
    try { entries.push({ name: 'portal.db', data: fs.readFileSync(path.join(DATA_DIR, 'portal.db')) }); } catch {}
    try {
      for (const f of fs.readdirSync(UPLOADS_DIR)) {
        try {
          const full = path.join(UPLOADS_DIR, f);
          if (fs.statSync(full).isFile()) entries.push({ name: `uploads/${f}`, data: fs.readFileSync(full) });
        } catch {}
      }
    } catch {}
    if (!entries.length) return redirect(res, '/admin/config', { token: c.session.token, type: 'error', message: 'Nada para copiar ainda (nenhum dado salvo).' });
    const zip = buildZip(entries);
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    res.writeHead(200, {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="backup-portal-${stamp}.zip"`,
      'Content-Length': zip.length,
      'Cache-Control': 'no-store',
    });
    res.end(zip);
  },

  videosList(req, res) {
    const c = ctx(req);
    const items = db.prepare('SELECT * FROM videos ORDER BY created_at DESC, id DESC').all();
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(av.videosPage(items, c.csrf));
  },

  videosCreate(req, res, params, url, c) {
    const { fields } = req.__body;
    const vUrl = String(fields.url || '').trim();
    const title = String(fields.title || '').trim();
    if (!vUrl) return redirect(res, '/admin/videos', { token: c.session.token, type: 'error', message: 'Cole o link do vídeo.' });
    const meta = videoEmbed(vUrl);
    if (!meta) return redirect(res, '/admin/videos', { token: c.session.token, type: 'error', message: 'Link de vídeo não reconhecido. Use um link do YouTube, Vimeo, Facebook, TikTok ou Google Drive.' });
    db.prepare('INSERT INTO videos (title, url, provider) VALUES (?, ?, ?)').run(title, vUrl, meta.provider);
    redirect(res, '/admin/videos', { token: c.session.token, type: 'ok', message: 'Vídeo adicionado à galeria!' });
  },

  videosDelete(req, res, params, url, c) {
    db.prepare('DELETE FROM videos WHERE id = ?').run(Number(params[0]));
    redirect(res, '/admin/videos', { token: c.session.token, type: 'ok', message: 'Vídeo excluído.' });
  },

  radioPage(req, res) {
    const c = ctx(req);
    const settings = {
      radio_enabled: getSetting('radio_enabled', '0'),
      radio_name: getSetting('radio_name'),
      radio_url: getSetting('radio_url'),
    };
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(av.radioPage(settings, c.csrf));
  },

  async radioSave(req, res) {
    const c = ctx(req);
    const fields = req.__body.fields;
    const url = String(fields.radio_url || '').trim();
    if (!/^https?:\/\//i.test(url)) {
      return redirect(res, '/admin/radio', { token: c.session.token, type: 'error', message: 'A URL do streaming deve começar com http:// ou https://.' });
    }
    setSetting('radio_enabled', fields.radio_enabled === '1' ? '1' : '0');
    setSetting('radio_name', String(fields.radio_name || '').trim().slice(0, 100));
    setSetting('radio_url', url);
    redirect(res, '/admin/radio', { token: c.session.token, type: 'ok', message: 'Rádio atualizada!' });
  },

  settingsPage(req, res) {
    const c = ctx(req);
    const settings = {
      site_name: getSetting('site_name'),
      site_logo: getSetting('site_logo'),
      theme_primary: getSetting('theme_primary') || '#c4170c',
      theme_dark: getSetting('theme_dark') || '#9a120a',
      site_slogan: getSetting('site_slogan'),
      about: getSetting('about'),
      instagram: getSetting('instagram'),
      facebook: getSetting('facebook'),
      whatsapp: getSetting('whatsapp'),
      ad_price_banner_topo: getSetting('ad_price_banner_topo'),
      ad_price_banner_lateral: getSetting('ad_price_banner_lateral'),
      ad_price_materia: getSetting('ad_price_materia'),
      ad_price_social: getSetting('ad_price_social'),
    };
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(av.settingsPage(settings, c.csrf, c.user));
  },

  async settingsSave(req, res) {
    const c = ctx(req);
    const { fields, files } = req.__body;
    setSetting('site_name', String(fields.site_name || '').trim().slice(0, 80) || 'Portal Premium');
    if (String(fields.remove_logo || '') === '1') {
      setSetting('site_logo', '');
    } else if (files && files.logo) {
      const uploaded = saveUpload(files.logo, UPLOADS_DIR);
      if (uploaded) setSetting('site_logo', uploaded);
    }
    setSetting('site_slogan', String(fields.site_slogan || '').trim().slice(0, 140));
    const hexColor = (v) => (/^#[0-9a-fA-F]{6}$/.test(String(v || '').trim()) ? String(v).trim().toLowerCase() : '');
    setSetting('theme_primary', hexColor(fields.theme_primary));
    setSetting('theme_dark', hexColor(fields.theme_dark));
    setSetting('about', String(fields.about || '').trim().slice(0, 600));
    setSetting('instagram', String(fields.instagram || '').trim().slice(0, 200));
    setSetting('facebook', String(fields.facebook || '').trim().slice(0, 200));
    setSetting('whatsapp', String(fields.whatsapp || '').replace(/\D/g, '').slice(0, 20));
    setSetting('ad_price_banner_topo', String(fields.ad_price_banner_topo || '').trim().slice(0, 60));
    setSetting('ad_price_banner_lateral', String(fields.ad_price_banner_lateral || '').trim().slice(0, 60));
    setSetting('ad_price_materia', String(fields.ad_price_materia || '').trim().slice(0, 60));
    setSetting('ad_price_social', String(fields.ad_price_social || '').trim().slice(0, 60));
    redirect(res, '/admin/config', { token: c.session.token, type: 'ok', message: 'Configurações salvas!' });
  },

  async passwordChange(req, res) {
    const c = ctx(req);
    const fields = req.__body.fields;
    const current = String(fields.current || '');
    const password = String(fields.password || '');
    const confirm = String(fields.confirm || '');
    if (!verifyPassword(current, c.user.password_hash)) {
      return redirect(res, '/admin/config', { token: c.session.token, type: 'error', message: 'Senha atual incorreta.' });
    }
    if (password.length < 8) {
      return redirect(res, '/admin/config', { token: c.session.token, type: 'error', message: 'A nova senha deve ter pelo menos 8 caracteres.' });
    }
    if (password !== confirm) {
      return redirect(res, '/admin/config', { token: c.session.token, type: 'error', message: 'As senhas não conferem.' });
    }
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), c.user.id);
    redirect(res, '/admin/config', { token: c.session.token, type: 'ok', message: 'Senha alterada com sucesso!' });
  },
};

const wrapped = {};
for (const [name, handler] of Object.entries(handlers)) {
  if (['loginPage', 'login'].includes(name)) {
    wrapped[name] = handler;
  } else {
    wrapped[name] = requireAuth(handler);
  }
}

module.exports = wrapped;
