'use strict';

const { esc, formatDateTime, timeAgo, excerpt, initials, youtubeId, videoEmbed } = require('./util');

const WEEKDAYS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

function todayLabel() {
  const now = new Date();
  const fmt = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Belem' });
  const parts = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Belem', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(now);
  const get = (t) => parts.find((p) => p.type === t)?.value || '';
  return `${get('weekday')}, ${get('day')} de ${get('month')} de ${get('year')}`;
}

function layout(settings, categories, content, opts = {}) {
  const siteName = settings.site_name || 'Agência Bragança';
  const siteLogo = settings.site_logo || '';
  const brandMark = siteLogo
    ? `<img class="brand-logo" src="${esc(siteLogo)}" alt="${esc(siteName)}">`
    : `<span class="brand-badge">${esc(initials(siteName))}</span>`;
  const title = opts.title ? `${opts.title} — ${siteName}` : `${siteName} — ${settings.site_slogan || 'Notícias de Bragança/PA'}`;
  const og = opts.og || {};
  const hexColor = (v) => (/^#[0-9a-fA-F]{6}$/.test(String(v || '').trim()) ? String(v).trim().toLowerCase() : '');
  const themePrimary = hexColor(settings.theme_primary);
  const themeDark = hexColor(settings.theme_dark);
  const themeStyle = (themePrimary || themeDark)
    ? `<style>:root{${themePrimary ? `--red:${themePrimary};` : ''}${themeDark ? `--red-dark:${themeDark};` : ''}}</style>`
    : '';
  const ogTags = `\n<meta property="og:type" content="${esc(og.type || 'website')}">\n<meta property="og:site_name" content="${esc(siteName)}">\n<meta property="og:title" content="${esc(title)}">\n<meta property="og:description" content="${esc(opts.description || settings.site_slogan || siteName)}">\n${og.url ? `<meta property="og:url" content="${esc(og.url)}">\n` : ''}${og.image ? `<meta property="og:image" content="${esc(og.image)}">\n<meta property="og:image:alt" content="${esc(og.imageAlt || title)}">\n` : ''}<meta name="twitter:card" content="${og.image ? 'summary_large_image' : 'summary'}">`;
  const radioEnabled = settings.radio_enabled === '1';
  const social = [];
  if (settings.instagram) social.push(`<a href="${esc(settings.instagram)}" target="_blank" rel="noopener" aria-label="Instagram">Instagram</a>`);
  if (settings.facebook) social.push(`<a href="${esc(settings.facebook)}" target="_blank" rel="noopener" aria-label="Facebook">Facebook</a>`);
  if (settings.whatsapp) social.push(`<a href="https://wa.me/${esc(String(settings.whatsapp).replace(/\D/g, ''))}" target="_blank" rel="noopener" aria-label="WhatsApp">WhatsApp</a>`);

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(opts.description || settings.site_slogan || siteName)}">
${ogTags}
${og.url ? `<link rel="canonical" href="${esc(og.url)}">\n` : ''}<link rel="icon" href="${esc(siteLogo || '/img/favicon.svg')}"${siteLogo && !siteLogo.endsWith('.svg') ? '' : ' type="image/svg+xml"'}>
<link rel="stylesheet" href="/css/portal.css">
${themeStyle}
</head>
<body>
<a class="skip-link" href="#conteudo">Ir para o conteúdo</a>
<header class="topbar">
  <div class="container topbar-inner">
    <span class="topbar-date">${todayLabel()}</span>
    <span class="topbar-live"><span class="dot"></span> Ao vivo agora</span>
    <nav class="topbar-social">${social.join('') || '<span>Bragança/PA e região</span>'}</nav>
  </div>
</header>

<header class="masthead">
  <div class="container masthead-inner">
    <a class="brand" href="/">
      ${brandMark}
      <span class="brand-text">
        <strong>${esc(siteName)}</strong>
        <small>${esc(settings.site_slogan || 'Bragança/PA e região')}</small>
      </span>
    </a>
    <form class="search" action="/buscar" method="get" role="search">
      <input type="search" name="q" placeholder="Buscar notícias…" aria-label="Buscar notícias" value="${esc(opts.q || '')}">
      <button type="submit" aria-label="Buscar">Buscar</button>
    </form>
  </div>
  <nav class="catnav" aria-label="Editorias">
    <div class="container catnav-inner">
      <a href="/" class="${opts.activeCat === 'home' ? 'active' : ''}">Início</a>
      ${categories.map((c) => `<a href="/editoria/${esc(c.slug)}" class="${opts.activeCat === c.slug ? 'active' : ''}">${esc(c.name)}</a>`).join('')}
      <a href="/galeria" class="${opts.activeCat === 'galeria' ? 'active' : ''}">Galeria</a>
      <a href="/videos" class="${opts.activeCat === 'videos' ? 'active' : ''}">Vídeos</a>
      <a href="/anuncie" class="${opts.activeCat === 'anuncie' ? 'active' : ''}">Anuncie</a>
    </div>
  </nav>
</header>

<main id="conteudo">
${content}
</main>

<footer class="footer">
  <div class="container footer-grid">
    <div>
      <a class="brand brand-footer" href="/">
        ${brandMark}
        <span class="brand-text"><strong>${esc(siteName)}</strong><small>${esc(settings.site_slogan || '')}</small></span>
      </a>
      <p class="footer-about">${esc(settings.about || '')}</p>
    </div>
    <div>
      <h4>Editorias</h4>
      <ul>${categories.map((c) => `<li><a href="/editoria/${esc(c.slug)}">${esc(c.name)}</a></li>`).join('')}</ul>
    </div>
    <div>
      <h4>Institucional</h4>
      <ul>
        <li><a href="/galeria">Galeria de fotos</a></li>
        <li><a href="/videos">Galeria de vídeos</a></li>
        <li><a href="/anuncie">Anuncie aqui</a></li>
        <li><a href="/buscar">Buscar</a></li>
        <li><a href="/admin">Área administrativa</a></li>
      </ul>
    </div>
    <div>
      <h4>Siga o portal</h4>
      <ul>${social.length ? social.map((s) => `<li>${s}</li>`).join('') : '<li>Em breve</li>'}</ul>
    </div>
  </div>
  <div class="container footer-base">
    <span>© ${new Date().getFullYear()} ${esc(siteName)}. Todos os direitos reservados.</span>
    <span>Bragança/PA — Brasil</span>
  </div>
</footer>

${radioEnabled ? `
<div class="radio-bar" id="radioBar" data-url="${esc(settings.radio_url || '')}">
  <div class="container radio-inner">
    <button class="radio-play" id="radioPlay" aria-label="Ouvir rádio ao vivo" aria-pressed="false">
      <span class="radio-icon" id="radioIcon">▶</span>
    </button>
    <div class="radio-info">
      <strong>${esc(settings.radio_name || 'Rádio ao vivo')}</strong>
      <span class="radio-status" id="radioStatus"><span class="dot"></span> AO VIVO — toque para ouvir</span>
    </div>
    <div class="radio-vol">
      <span aria-hidden="true">🔊</span>
      <input type="range" id="radioVolume" min="0" max="100" value="80" aria-label="Volume da rádio">
    </div>
  </div>
  <audio id="radioAudio" preload="none" src="${esc(settings.radio_url || '')}"></audio>
</div>` : ''}
<script src="/js/portal.js" defer></script>
</body>
</html>`;
}

function newsCard(item, size = 'small') {
  const img = item.image || '/img/placeholder.svg';
  const catName = item.category_name ? `<span class="card-cat">${esc(item.category_name)}</span>` : '';
  if (size === 'hero') {
    return `
    <article class="card card-hero reveal">
      <a href="/noticia/${esc(item.slug)}">
        <div class="card-img"><img src="${esc(img)}" alt="${esc(item.title)}" loading="eager"></div>
        <div class="card-body">
          ${catName}
          <h2>${esc(item.title)}</h2>
          <p>${esc(item.subtitle || excerpt(item.content, 180))}</p>
          <time>${timeAgo(item.created_at)}</time>
        </div>
      </a>
    </article>`;
  }
  if (size === 'medium') {
    return `
    <article class="card card-medium reveal">
      <a href="/noticia/${esc(item.slug)}">
        <div class="card-img"><img src="${esc(img)}" alt="${esc(item.title)}" loading="lazy"></div>
        <div class="card-body">
          ${catName}
          <h3>${esc(item.title)}</h3>
          <time>${timeAgo(item.created_at)}</time>
        </div>
      </a>
    </article>`;
  }
  return `
  <article class="card card-small">
    <a href="/noticia/${esc(item.slug)}">
      <div class="card-img"><img src="${esc(img)}" alt="${esc(item.title)}" loading="lazy"></div>
      <div class="card-body">
        ${catName}
        <h3>${esc(item.title)}</h3>
        <time>${timeAgo(item.created_at)}</time>
      </div>
    </a>
  </article>`;
}

function ticker(items) {
  const seq = items.map((i) => `<a href="/noticia/${esc(i.slug)}"><span class="ticker-time">${timeAgo(i.created_at)}</span> ${esc(i.title)}</a>`).join('<span class="ticker-sep">•</span>');
  return `
  <div class="ticker" aria-label="Últimas notícias">
    <div class="container ticker-inner">
      <span class="ticker-label">ÚLTIMAS</span>
      <div class="ticker-viewport"><div class="ticker-track">${seq}<span class="ticker-sep">•</span>${seq}</div></div>
    </div>
  </div>`;
}

function home(settings, categories, data) {
  const { hero, secondary, latest, mostRead, sponsors, photos } = data;
  const content = `
  <h1 style="position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0">${esc(settings.site_name)} — ${esc(settings.site_slogan || 'Notícias de Bragança/PA')}</h1>
  ${ticker(latest)}
  <div class="container section">
    <div class="hero-grid">
      ${hero ? newsCard(hero, 'hero') : '<div class="card card-hero"><div class="card-body"><h2>Bem-vindo ao portal!</h2><p>As primeiras notícias aparecerão aqui assim que forem publicadas no painel de administração.</p></div></div>'}
      <div class="hero-side">
        ${secondary.map((n) => newsCard(n, 'medium')).join('')}
      </div>
    </div>
  </div>

  <div class="container section two-col">
    <section aria-labelledby="ultimas">
      <h2 class="section-title" id="ultimas">Últimas notícias</h2>
      <div class="list-latest">
        ${latest.map((n) => `
        <article class="row-item">
          <a href="/noticia/${esc(n.slug)}">
            <img src="${esc(n.image || '/img/placeholder.svg')}" alt="" loading="lazy">
            <div>
              <span class="card-cat">${esc(n.category_name || 'Geral')}</span>
              <h3>${esc(n.title)}</h3>
              <time>${formatDateTime(n.created_at)}</time>
            </div>
          </a>
        </article>`).join('') || '<p>Ainda não há notícias publicadas.</p>'}
      </div>
    </section>
    <aside>
      <h2 class="section-title">Mais lidas</h2>
      <ol class="most-read">
        ${mostRead.map((n, i) => `
        <li>
          <a href="/noticia/${esc(n.slug)}">
            <span class="rank">${i + 1}</span>
            <div><h3>${esc(n.title)}</h3><time>${timeAgo(n.created_at)}</time></div>
          </a>
        </li>`).join('') || '<li class="empty">Sem dados ainda.</li>'}
      </ol>
      <div class="ad-box">
        <span>Anuncie aqui</span>
        <small>Espaço publicitário — fale com a gente</small>
      </div>
    </aside>
  </div>

  ${sponsors.length ? `
  <section class="sponsors-band">
    <div class="container">
      <h2 class="section-title"><span>Patrocinadores</span></h2>
      <div class="sponsors-row">
        ${sponsors.map((s) => `
        <a class="sponsor" href="${s.link ? esc(s.link) : '#'}" ${s.link ? 'target="_blank" rel="noopener"' : ''} title="${esc(s.name)}">
          <img src="${esc(s.image || '/img/sponsor-1.svg')}" alt="${esc(s.name)}" loading="lazy">
        </a>`).join('')}
      </div>
    </div>
  </section>` : ''}

  ${photos.length ? `
  <div class="container section">
    <h2 class="section-title">Galeria <a class="see-all" href="/galeria">ver todas</a></h2>
    <div class="gallery-strip">
      ${photos.slice(0, 4).map((p) => `
      <a class="gallery-item reveal" href="/galeria">
        <img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy">
        <span>${esc(p.title)}</span>
      </a>`).join('')}
    </div>
  </div>` : ''}
  <div class="radio-spacer" aria-hidden="true"></div>
  `;
  return layout(settings, categories, content, { activeCat: 'home' });
}

/**
 * Corpo da matéria com formatacao automatica.
 * Se o texto nao tem NENHUMA tag de paragrafo (p, h1-h6, ul/ol, blockquote, table, pre),
 * significa que foi digitado sem formatacao: transforma linhas em paragrafos
 * (linha em branco = novo paragrafo; quebra simples = <br>) para nunca
 * exibir um bloco unico sem espacamento.
 */
function formatBody(raw) {
  const html = String(raw || '');
  if (/<\s*(p|h[1-6]\b|ul\b|ol\b|li\b|blockquote\b|table\b|pre\b|div\b|figure\b)/i.test(html)) {
    return html;
  }
  const text = html.replace(/\r\n?/g, '\n').trim();
  if (!text) return '';
  return text
    .split(/\n\s*\n/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${block.replace(/\n/g, '<br>')}</p>`)
    .join('\n');
}

function article(settings, categories, item, related, share = {}) {
  const shareUrl = share.shareUrl || '';
  const shareText = `${item.title}${shareUrl ? `\n${shareUrl}` : ''}`;
  const content = `
  <div class="container section article">
    <nav class="breadcrumb"><a href="/">Início</a> › <a href="/editoria/${esc(item.category_slug || '')}">${esc(item.category_name || 'Notícias')}</a></nav>
    <span class="card-cat">${esc(item.category_name || 'Geral')}</span>
    <h1>${esc(item.title)}</h1>
    ${item.subtitle ? `<p class="article-sub">${esc(item.subtitle)}</p>` : ''}
    <div class="article-meta">
      <span>Por <strong>${esc(item.author)}</strong></span>
      <time>${formatDateTime(item.created_at)}</time>
      <span>${item.views} visualizações</span>
    </div>
    ${item.image ? `<figure class="article-img"><img src="${esc(item.image)}" alt="${esc(item.title)}"></figure>` : ''}
    ${(() => {
      const vid = videoEmbed(item.video_url);
      if (!vid) return '';
      return `<div class="article-video"><div class="video-frame"><iframe src="${esc(vid.embed)}" title="Vídeo da matéria: ${esc(item.title)}" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div></div>`;
    })()}
    ${(() => {
      let fotos = [];
      try { fotos = JSON.parse(item.photos || '[]'); } catch { fotos = []; }
      if (!Array.isArray(fotos) || !fotos.length) return '';
      return `<section class="article-gallery">
        <h2 class="gallery-title">Fotos da matéria (${fotos.length})</h2>
        <div class="gallery-grid">
          ${fotos.map((p, i) => `<img class="gallery-thumb" src="${esc(p)}" alt="${esc(item.title)} — foto ${i + 1}" loading="lazy">`).join('')}
        </div>
      </section>`;
    })()}
    <div class="article-body">${formatBody(item.content)}</div>
    <div class="share">
      <span>Compartilhe:</span>
      <a href="https://wa.me/?text=${encodeURIComponent(shareText)}" target="_blank" rel="noopener">WhatsApp</a>
      <a href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}" id="shareFb" target="_blank" rel="noopener">Facebook</a>
      <button type="button" id="copyLink">Copiar link</button>
    </div>
  </div>
  ${related.length ? `
  <div class="container section">
    <h2 class="section-title">Leia também</h2>
    <div class="grid-3">
      ${related.map((n) => newsCard(n, 'medium')).join('')}
    </div>
  </div>` : ''}
  <div class="radio-spacer" aria-hidden="true"></div>`;
  return layout(settings, categories, content, {
    title: item.title,
    description: item.subtitle || excerpt(item.content),
    activeCat: item.category_slug,
    og: { type: 'article', url: shareUrl, image: share.ogImage, imageAlt: item.title },
  });
}

function categoryPage(settings, categories, cat, items) {
  const content = `
  <div class="container section">
    <h1 class="page-title">${esc(cat ? cat.name : 'Notícias')}</h1>
    <div class="grid-3">
      ${items.map((n) => newsCard(n, 'medium')).join('') || '<p>Nenhuma notícia nesta editoria ainda.</p>'}
    </div>
  </div>
  <div class="radio-spacer" aria-hidden="true"></div>`;
  return layout(settings, categories, content, { title: cat ? cat.name : 'Notícias', activeCat: cat ? cat.slug : '' });
}

function searchPage(settings, categories, query, items) {
  const content = `
  <div class="container section">
    <h1 class="page-title">Busca: “${esc(query)}”</h1>
    <p class="muted">${items.length} resultado(s) encontrado(s)</p>
    <div class="grid-3">
      ${items.map((n) => newsCard(n, 'medium')).join('') || '<p>Nada encontrado. Tente outra palavra-chave.</p>'}
    </div>
  </div>
  <div class="radio-spacer" aria-hidden="true"></div>`;
  return layout(settings, categories, content, { title: `Busca: ${query}`, q: query });
}

function galleryPage(settings, categories, photos) {
  const content = `
  <div class="container section">
    <h1 class="page-title">Galeria de fotos</h1>
    <div class="gallery-grid">
      ${photos.map((p) => `
      <figure class="gallery-item reveal">
        <img src="${esc(p.image)}" alt="${esc(p.title)}" loading="lazy">
        <figcaption>${esc(p.title)}</figcaption>
      </figure>`).join('') || '<p>A galeria está vazia. Envie fotos pelo painel de administração.</p>'}
    </div>
  </div>
  <div class="radio-spacer" aria-hidden="true"></div>`;
  return layout(settings, categories, content, { title: 'Galeria', activeCat: 'galeria' });
}

function videoGalleryPage(settings, categories, videos) {
  const content = `
  <div class="container section">
    <h1 class="page-title">Galeria de vídeos</h1>
    ${videos.length ? `
    <div class="video-grid">
      ${videos.map((v) => {
        const vid = videoEmbed(v.url);
        if (!vid) return '';
        return `
        <article class="video-card reveal">
          <div class="video-frame video-frame-card"><iframe src="${esc(vid.embed)}" title="${esc(v.title || 'Vídeo')}" loading="lazy" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe></div>
          <div class="video-card-foot">
            ${v.title ? `<h2 class="video-card-title">${esc(v.title)}</h2>` : '<h2 class="video-card-title">Vídio</h2>'}
            <span class="video-provider">${esc(v.provider || vid.provider)}</span>
          </div>
        </article>`;
      }).join('') || '<p>Nenhum vídeo ainda.</p>'}
    </div>` : '<p>Nenhum vídeo ainda. Os vídeos publicados pela equipe aparecem aqui.</p>'}
  </div>
  <div class="radio-spacer" aria-hidden="true"></div>`;
  return layout(settings, categories, content, { title: 'Vídeos', activeCat: 'videos' });
}

function advertisePage(settings, categories, data = {}) {
  const stats = data.stats || { total_views: 0, total_news: 0, total_categories: 0 };
  const sponsors = data.sponsors || [];
  const waLink = data.waLink || '';
  const plans = data.plans || {};
  const priceOf = (v) => esc(String(v || '').trim() || 'Consulte-nos');
  const siteName = settings.site_name || 'Portal Premium';
  const contactLinks = [
    waLink ? `<a class="ad-btn" href="${esc(waLink)}" target="_blank" rel="noopener">💬 Falar no WhatsApp</a>` : '',
    settings.instagram ? `<a class="ad-btn-ghost" href="${esc(settings.instagram)}" target="_blank" rel="noopener">📸 Chamar no Instagram</a>` : '',
  ].filter(Boolean).join(' ');
  const content = `
  <div class="container section ad-hero">
    <h1 class="page-title">Anuncie aqui</h1>
    <p class="ad-lead">Seu negócio na frente de quem acompanha as notícias da cidade todos os dias. Escolha o espaço que combina com a sua marca e fale com a gente — a arte do anúncio a gente ajuda a fazer.</p>
    <div class="ad-stats">
      <div class="ad-stat"><strong>${Number(stats.total_views || 0).toLocaleString('pt-BR')}</strong><span>visualizações nas matérias</span></div>
      <div class="ad-stat"><strong>${Number(stats.total_news || 0).toLocaleString('pt-BR')}</strong><span>matérias publicadas</span></div>
      <div class="ad-stat"><strong>${Number(stats.total_categories || 0).toLocaleString('pt-BR')}</strong><span>editorias ativas</span></div>
    </div>
  </div>
  <div class="container section">
    <h2 class="section-title">Espaços publicitários</h2>
    <div class="ad-plans">
      <article class="ad-plan">
        <h3>🏅 Banner no topo</h3>
        <p>Aparece no topo do portal, em todas as páginas. Quem entra, vê.</p>
        <span class="ad-price">${priceOf(plans.banner_topo)}</span>
      </article>
      <article class="ad-plan ad-plan-featured">
        <h3>⭐ Banner lateral</h3>
        <p>Fixo na lateral durante a leitura das matérias. Alta visibilidade o dia inteiro.</p>
        <span class="ad-price">${priceOf(plans.banner_lateral)}</span>
      </article>
      <article class="ad-plan">
        <h3>📰 Matéria patrocinada</h3>
        <p>Matéria contando sobre seu negócio, publicada no portal com selo de patrocínio.</p>
        <span class="ad-price">${priceOf(plans.materia)}</span>
      </article>
      <article class="ad-plan">
        <h3>📱 Post nas redes</h3>
        <p>Divulgação do seu negócio nas redes sociais do ${esc(siteName)}.</p>
        <span class="ad-price">${priceOf(plans.social)}</span>
      </article>
    </div>
    <p class="muted">Valores mensais. Pacotes fechados e campanhas especiais sob consulta.</p>
    <div class="ad-contact">
      ${contactLinks || '<p class="muted">Fale com a gente pelas redes sociais no topo do site.</p>'}
    </div>
  </div>
  ${sponsors.length ? `
  <div class="container section">
    <h2 class="section-title">Quem já anuncia</h2>
    <div class="ad-clients">
      ${sponsors.map((s) => s.image
        ? `<img src="${esc(s.image)}" alt="${esc(s.name)}" title="${esc(s.name)}" loading="lazy">`
        : `<span class="ad-client-name">${esc(s.name)}</span>`).join('')}
    </div>
  </div>` : ''}
  <div class="radio-spacer" aria-hidden="true"></div>`;
  return layout(settings, categories, content, {
    title: 'Anuncie aqui',
    description: `Anuncie no ${siteName}: banners, matérias patrocinadas e divulgação nas redes sociais. Fale com a gente.`,
    activeCat: 'anuncie',
  });
}

function errorPage(settings, categories, code, message) {
  const content = `
  <div class="container section center">
    <h1 class="page-title">${code}</h1>
    <p>${esc(message)}</p>
    <p><a class="btn" href="/">Voltar para a página inicial</a></p>
  </div>`;
  return layout(settings, categories, content, { title: `Erro ${code}` });
}

module.exports = { home, article, categoryPage, searchPage, galleryPage, videoGalleryPage, advertisePage, errorPage };
