'use strict';

const { db, getSetting } = require('../lib/db');
const views = require('../lib/views');

function getSettings() {
  return {
    site_name: getSetting('site_name'),
    site_logo: getSetting('site_logo'),
    theme_primary: getSetting('theme_primary'),
    theme_dark: getSetting('theme_dark'),
    site_slogan: getSetting('site_slogan'),
    radio_enabled: getSetting('radio_enabled', '0'),
    radio_name: getSetting('radio_name'),
    radio_url: getSetting('radio_url'),
    whatsapp: getSetting('whatsapp'),
    instagram: getSetting('instagram'),
    facebook: getSetting('facebook'),
    about: getSetting('about'),
  };
}

function getCategories() {
  return db.prepare('SELECT * FROM categories ORDER BY position, name').all();
}

const BASE_SELECT = `
  SELECT n.*, c.name AS category_name, c.slug AS category_slug
  FROM news n LEFT JOIN categories c ON c.id = n.category_id
  WHERE n.published = 1
`;

function home() {
  const settings = getSettings();
  const categories = getCategories();
  const hero = db.prepare(`${BASE_SELECT} AND n.featured = 1 ORDER BY n.created_at DESC LIMIT 1`).get();
  const secondary = db.prepare(
    `${BASE_SELECT} AND n.id != COALESCE(?, -1) ORDER BY n.created_at DESC LIMIT 2`
  ).all(hero ? hero.id : -1);
  const latest = db.prepare(`${BASE_SELECT} ORDER BY n.created_at DESC LIMIT 8`).all();
  const mostRead = db.prepare(`${BASE_SELECT} ORDER BY n.views DESC, n.created_at DESC LIMIT 5`).all();
  const sponsors = db.prepare('SELECT * FROM sponsors WHERE active = 1 ORDER BY position, id').all();
  const photos = db.prepare('SELECT * FROM gallery ORDER BY created_at DESC, id DESC LIMIT 8').all();
  return views.home(settings, categories, { hero, secondary, latest, mostRead, sponsors, photos });
}

function article(slug, origin = '') {
  const settings = getSettings();
  const categories = getCategories();
  const item = db.prepare(
    `SELECT n.*, c.name AS category_name, c.slug AS category_slug
     FROM news n LEFT JOIN categories c ON c.id = n.category_id
     WHERE n.slug = ? AND n.published = 1`
  ).get(slug);
  if (!item) return { status: 404, html: views.errorPage(settings, categories, 404, 'Notícia não encontrada ou não publicada.') };
  db.prepare('UPDATE news SET views = views + 1 WHERE id = ?').run(item.id);
  const related = db.prepare(
    `${BASE_SELECT} AND n.id != ? AND (n.category_id = ? OR ? IS NULL) ORDER BY n.created_at DESC LIMIT 3`
  ).all(item.id, item.category_id, item.category_id);
  const shareUrl = `${origin}/noticia/${item.slug}`;
  const ogImage = item.image
    ? (item.image.startsWith('http') ? item.image : `${origin}${item.image}`)
    : `${origin}/img/placeholder.svg`;
  return { status: 200, html: views.article(settings, categories, item, related, { shareUrl, ogImage }) };
}

function categoryPage(slug) {
  const settings = getSettings();
  const categories = getCategories();
  const cat = db.prepare('SELECT * FROM categories WHERE slug = ?').get(slug);
  if (!cat) return { status: 404, html: views.errorPage(settings, categories, 404, 'Editoria não encontrada.') };
  const items = db.prepare(`${BASE_SELECT} AND n.category_id = ? ORDER BY n.created_at DESC LIMIT 30`).all(cat.id);
  return { status: 200, html: views.categoryPage(settings, categories, cat, items) };
}

function search(q) {
  const settings = getSettings();
  const categories = getCategories();
  const term = String(q || '').trim().slice(0, 100);
  let items = [];
  if (term) {
    const like = `%${term}%`;
    items = db.prepare(`${BASE_SELECT} AND (n.title LIKE ? OR n.subtitle LIKE ? OR n.content LIKE ?) ORDER BY n.created_at DESC LIMIT 30`).all(like, like, like);
  }
  return { status: 200, html: views.searchPage(settings, categories, term, items) };
}

function gallery() {
  const settings = getSettings();
  const categories = getCategories();
  const photos = db.prepare('SELECT * FROM gallery ORDER BY created_at DESC, id DESC LIMIT 60').all();
  return { status: 200, html: views.galleryPage(settings, categories, photos) };
}

function notFound() {
  const settings = getSettings();
  const categories = getCategories();
  return { status: 404, html: views.errorPage(settings, categories, 404, 'Página não encontrada.') };
}

function videos() {
  const settings = getSettings();
  const categories = getCategories();
  const items = db.prepare('SELECT * FROM videos ORDER BY created_at DESC, id DESC LIMIT 60').all();
  return { status: 200, html: views.videoGalleryPage(settings, categories, items) };
}

function anuncie() {
  const settings = getSettings();
  const categories = getCategories();
  const stats = db.prepare(
    `SELECT
       (SELECT COALESCE(SUM(views), 0) FROM news WHERE published = 1) AS total_views,
       (SELECT COUNT(*) FROM news WHERE published = 1) AS total_news,
       (SELECT COUNT(*) FROM categories) AS total_categories`
  ).get();
  const sponsors = db.prepare('SELECT name, image, link FROM sponsors WHERE active = 1 ORDER BY position, id LIMIT 12').all();
  const wa = String(settings.whatsapp || '').replace(/\D/g, '');
  const waLink = wa ? `https://wa.me/${wa}?text=${encodeURIComponent(`Olá! Quero anunciar no ${settings.site_name || 'portal'}.`)}` : '';
  const plans = {
    banner_topo: getSetting('ad_price_banner_topo'),
    banner_lateral: getSetting('ad_price_banner_lateral'),
    materia: getSetting('ad_price_materia'),
    social: getSetting('ad_price_social'),
  };
  return { status: 200, html: views.advertisePage(settings, categories, { stats, sponsors, waLink, plans }) };
}

module.exports = { getSettings, getCategories, home, article, categoryPage, search, gallery, videos, anuncie, notFound };
