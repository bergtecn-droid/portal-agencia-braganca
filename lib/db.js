'use strict';

const { DatabaseSync } = require('node:sqlite');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const db = new DatabaseSync(path.join(DATA_DIR, 'portal.db'));

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  try {
    const [salt, hash] = String(stored).split(':');
    const candidate = crypto.scryptSync(password, salt, 64);
    return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), candidate);
  } catch {
    return false;
  }
}

db.exec(`
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    name          TEXT NOT NULL DEFAULT '',
    created_at    TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS categories (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    name     TEXT NOT NULL,
    slug     TEXT NOT NULL UNIQUE,
    position INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS news (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
    title       TEXT NOT NULL,
    slug        TEXT NOT NULL UNIQUE,
    subtitle    TEXT NOT NULL DEFAULT '',
    content     TEXT NOT NULL DEFAULT '',
    image       TEXT NOT NULL DEFAULT '',
    video_url   TEXT NOT NULL DEFAULT '',
    photos      TEXT NOT NULL DEFAULT '[]',
    author      TEXT NOT NULL DEFAULT 'Agência Bragança',
    published   INTEGER NOT NULL DEFAULT 1,
    featured    INTEGER NOT NULL DEFAULT 0,
    views       INTEGER NOT NULL DEFAULT 0,
    created_at  TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at  TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE INDEX IF NOT EXISTS idx_news_published ON news(published, created_at);
  CREATE INDEX IF NOT EXISTS idx_news_category  ON news(category_id);

  CREATE TABLE IF NOT EXISTS sponsors (
    id       INTEGER PRIMARY KEY AUTOINCREMENT,
    name     TEXT NOT NULL,
    image    TEXT NOT NULL DEFAULT '',
    link     TEXT NOT NULL DEFAULT '',
    active   INTEGER NOT NULL DEFAULT 1,
    position INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS gallery (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    title      TEXT NOT NULL DEFAULT '',
    image      TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS videos (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    title      TEXT NOT NULL DEFAULT '',
    url        TEXT NOT NULL,
    provider   TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

/* Migração suave: garante as colunas novas em bancos criados antes da atualização */
(function ensureNewsColumns() {
  const cols = db.prepare('PRAGMA table_info(news)').all().map((c) => c.name);
  if (!cols.includes('video_url')) db.exec("ALTER TABLE news ADD COLUMN video_url TEXT NOT NULL DEFAULT ''");
  if (!cols.includes('photos')) db.exec("ALTER TABLE news ADD COLUMN photos TEXT NOT NULL DEFAULT '[]'");
})();

function getSetting(key, fallback = '') {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  return row ? row.value : fallback;
}

function setSetting(key, value) {
  db.prepare(
    'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
  ).run(key, String(value));
}

function slugify(text) {
  return String(text)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 90) || 'noticia';
}

function uniqueSlug(table, base, excludeId = 0) {
  let slug = base;
  let i = 2;
  while (true) {
    const row =
      table === 'news'
        ? db.prepare('SELECT id FROM news WHERE slug = ? AND id != ?').get(slug, excludeId)
        : db.prepare('SELECT id FROM categories WHERE slug = ? AND id != ?').get(slug, excludeId);
    if (!row) return slug;
    slug = `${base}-${i++}`;
  }
}

function seed() {
  const hasUsers = db.prepare('SELECT COUNT(*) AS c FROM users').get().c > 0;
  if (!hasUsers) {
    db.prepare('INSERT INTO users (username, password_hash, name) VALUES (?, ?, ?)').run(
      'admin',
      hashPassword(process.env.ADMIN_PASSWORD || 'braganca123'),
      'Administrador'
    );
  }

  const hasCats = db.prepare('SELECT COUNT(*) AS c FROM categories').get().c > 0;
  if (!hasCats) {
    const insert = db.prepare('INSERT INTO categories (name, slug, position) VALUES (?, ?, ?)');
    [
      ['Bragança', 'braganca', 1],
      ['Região', 'regiao', 2],
      ['Política', 'politica', 3],
      ['Esportes', 'esportes', 4],
      ['Entretenimento', 'entretenimento', 5],
      ['Utilidade Pública', 'utilidade-publica', 6],
    ].forEach(([name, slug, pos]) => insert.run(name, slug, pos));
  }

  const hasNews = db.prepare('SELECT COUNT(*) AS c FROM news').get().c > 0;
  if (!hasNews) {
    const cat = (slug) => db.prepare('SELECT id FROM categories WHERE slug = ?').get(slug).id;
    const insertNews = db.prepare(`
      INSERT INTO news (category_id, title, slug, subtitle, content, image, author, published, featured, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const demo = [
      {
        slug: 'braganca-tem-nova-programacao-cultural-para-o-mes',
        cat: 'braganca',
        title: 'Bragança prepara agenda cultural cheia para o próximo mês',
        subtitle: 'Feiras, shows e ações na orla movimentam o comércio e o turismo da cidade.',
        image: '/img/placeholder-1.svg',
        featured: 1,
        content:
          '<p>A prefeitura de Bragança anunciou uma agenda cultural cheia para as próximas semanas, com feiras de artesanato, apresentações musicais e atividades para toda a família na orla da cidade.</p><p>Comerciantes da região central esperam movimentar o turismo no segundo fim de semana do mês, quando acontecem os principais shows. A entrada para todas as atrações será gratuita.</p><p>A programação completa será divulgada nos canais oficiais da Agência Bragança. Fique ligado!</p>',
      },
      {
        slug: 'time-da-cidade-disputa-final-do-campeonato-regional',
        cat: 'esportes',
        title: 'Time da cidade disputa final do campeonato regional no domingo',
        subtitle: 'Torcida espera casa cheia no estádio municipal para o jogo decisivo.',
        image: '/img/placeholder-2.svg',
        featured: 1,
        content:
          '<p>O time de Bragança está na final do campeonato regional. A partida acontece no domingo, às 16h, no estádio municipal.</p><p>A comissão técnica confirmou que todos os jogadores estão aptos e a expectativa é de casa cheia. A Agência Bragança transmitirá os lances em tempo real em nossas redes sociais.</p>',
      },
      {
        slug: 'regiao:obra-de-pavimentacao-avanca-na-estrada-vicinal',
        cat: 'regiao',
        title: 'Obra de pavimentação avança e encurta viagem até as praias',
        subtitle: 'Moradores e turistas comemoram o andamento das melhorias na estrada vicinal.',
        image: '/img/placeholder-3.svg',
        featured: 0,
        content:
          '<p>A pavimentação da estrada vicinal que liga a cidade às comunidades da zona litorânea avança a passos rápidos. Com a obra, o tempo de viagem até as praias da região deve cair quase pela metade.</p><p>A previsão é de que o trecho seja entregue antes da alta temporada, beneficiando moradores e turistas.</p>',
      },
      {
        slug: 'politica:camara-aprova-projeto-de-incentivo-ao-artesanto',
        cat: 'politica',
        title: 'Câmara aprova projeto de incentivo ao artesanato local',
        subtitle: 'A medida cria linha de apoio para artesãos e feiras populares do município.',
        image: '/img/placeholder-4.svg',
        featured: 0,
        content:
          '<p>A Câmara Municipal aprovou nesta semana um projeto de lei que cria uma linha de incentivo ao artesanato local, com apoio logístico para feiras e divulgação dos produtos bragantinos.</p><p>Pela proposta, os artesãos cadastrados poderão participar de feiras oficiais e ter espaço garantido em eventos da cidade.</p>',
      },
      {
        slug: 'entretenimento:festival-gastronomico-reune-restaurantes-na-praca',
        cat: 'entretenimento',
        title: 'Festival gastronômico reúne restaurantes na praça central',
        subtitle: 'Pratos típicos da culinária paraense serão destaque durante o evento.',
        image: '/img/placeholder-5.svg',
        featured: 0,
        content:
          '<p>O festival gastronômico de Bragança chega à praça central com a participação de dezenas de restaurantes e barracas típicos. O destaque fica para a culinária paraense: filhote, caldeirada, vatapá e doces regionais.</p><p>O evento conta também com apresentações culturais e espaço kids.</p>',
      },
      {
        slug: 'utilidade-publica:saiba-onde-tomar-vacina-na-sua-regiao',
        cat: 'utilidade-publica',
        title: 'Saiba onde tomar vacina na sua região',
        subtitle: 'Postos de saúde atendem em horário estendido durante a campanha.',
        image: '/img/placeholder-6.svg',
        featured: 0,
        content:
          '<p>A campanha de vacinação segue em todos os postos de saúde do município, com horário estendido até as 21h durante a semana.</p><p>É preciso levar documento com foto e cartão de vacinação. A relação completa dos postos está disponível na secretaria de saúde.</p>',
      },
    ];
    const now = Date.now();
    demo.forEach((n, i) => {
      const created = new Date(now - (i + 1) * 3600 * 1000 * 5).toISOString().replace('T', ' ').slice(0, 19);
      insertNews.run(cat(n.cat), n.title, n.slug, n.subtitle, n.content, n.image, 'Agência Bragança', 1, n.featured, created);
    });
  }

  const hasSponsors = db.prepare('SELECT COUNT(*) AS c FROM sponsors').get().c > 0;
  if (!hasSponsors) {
    const insert = db.prepare('INSERT INTO sponsors (name, image, link, active, position) VALUES (?, ?, ?, 1, ?)');
    insert.run('Seu Patrocinador Aqui', '/img/sponsor-1.svg', '', 1);
    insert.run('Comércio Local', '/img/sponsor-2.svg', '', 2);
    insert.run('Sua Empresa', '/img/sponsor-3.svg', '', 3);
    insert.run('Patrocine Já', '/img/sponsor-4.svg', '', 4);
  }

  const hasGallery = db.prepare('SELECT COUNT(*) AS c FROM gallery').get().c > 0;
  if (!hasGallery) {
    const insert = db.prepare('INSERT INTO gallery (title, image) VALUES (?, ?)');
    insert.run('Vista da orla de Bragança', '/img/photo-1.svg');
    insert.run('Festival cultural', '/img/photo-2.svg');
    insert.run('Esporte na cidade', '/img/photo-3.svg');
    insert.run('Culinária paraense', '/img/photo-4.svg');
  }

  const defaults = {
    site_name: 'Agência Bragança',
    site_logo: '',
    theme_primary: '',
    theme_dark: '',
    site_slogan: 'Notícias de Bragança/PA e região em tempo real',
    radio_enabled: '1',
    radio_name: 'Rádio Agência Bragança',
    radio_url: 'https://playerservices.streamtheworld.com/api/livestream-redirect/JOVEM_PAN_SP.mp3',
    whatsapp: '',
    instagram: 'https://www.instagram.com/agenciabragancapa',
    facebook: '',
    about:
      'A Agência Bragança é o seu portal de notícias de Bragança, no Pará, e região. Jornalismo local, esportes, utilidade pública e informação em tempo real, 24 horas por dia.',
  };
  Object.entries(defaults).forEach(([k, v]) => {
    if (!getSetting(k)) setSetting(k, v);
  });
}

seed();

module.exports = { db, hashPassword, verifyPassword, getSetting, setSetting, slugify, uniqueSlug };
