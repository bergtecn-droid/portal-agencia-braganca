'use strict';

const { esc, initials } = require('./util');
const { getSetting } = require('./db');

function adminBrandMark() {
  const siteName = getSetting('site_name') || 'Agência Bragança';
  const siteLogo = getSetting('site_logo') || '';
  return siteLogo
    ? `<img class="brand-logo" src="${esc(siteLogo)}" alt="${esc(siteName)}">`
    : `<span class="brand-badge">${esc(initials(siteName))}</span>`;
}

function adminLayout(title, content, csrf, flash, username = 'admin') {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} — Painel</title>
<meta name="robots" content="noindex, nofollow">
<link rel="icon" href="${esc(getSetting('site_logo') || '/img/favicon.svg')}"${(getSetting('site_logo') || '').endsWith('.svg') ? ' type="image/svg+xml"' : ''}>
<link rel="stylesheet" href="/css/admin.css">
</head>
<body>
${csrf ? `
<header class="admin-top">
  <div class="admin-top-inner">
    <a class="admin-brand" href="/admin">${adminBrandMark()} Painel <strong>${esc(getSetting('site_name') || 'Agência Bragança')}</strong></a>
    <nav class="admin-nav">
      <a href="/admin" class="">Dashboard</a>
      <a href="/admin/noticias">Notícias</a>
      <a href="/admin/editorias">Editorias</a>
      <a href="/admin/patrocinadores">Patrocinadores</a>
      <a href="/admin/galeria">Galeria</a>
      <a href="/admin/radio">Rádio</a>
      <a href="/admin/config">Configurações</a>
    </nav>
    <div class="admin-user">
      <span>${esc(username)}</span>
      <a class="btn-link" href="/" target="_blank">Ver portal ↗</a>
      <form method="post" action="/admin/logout" class="inline">
        <input type="hidden" name="_csrf" value="${esc(csrf)}">
        <button class="btn btn-outline btn-sm" type="submit">Sair</button>
      </form>
    </div>
  </div>
</header>` : ''}
<main class="admin-main">
${flash ? `<div class="flash flash-${esc(flash.type)}">${esc(flash.message)}</div>` : ''}
${content}
</main>
<script src="/js/admin.js" defer></script>
</body>
</html>`;
}

function loginPage(csrf, error) {
  const siteName = getSetting('site_name') || 'Agência Bragança';
  const siteLogo = getSetting('site_logo') || '';
  const loginMark = siteLogo
    ? `<img class="brand-logo big" src="${esc(siteLogo)}" alt="${esc(siteName)}">`
    : `<span class="brand-badge big">${esc(initials(siteName))}</span>`;
  const content = `
  <div class="login-wrap">
    <form class="login-card" method="post" action="/admin/login">
      ${loginMark}
      <h1>Área Administrativa</h1>
      <p class="muted">Painel do portal ${esc(siteName)}</p>
      ${error ? `<div class="flash flash-error">${esc(error)}</div>` : ''}
      <input type="hidden" name="_csrf" value="${esc(csrf)}">
      <label>Usuário
        <input type="text" name="username" required autofocus autocomplete="username">
      </label>
      <label>Senha
        <input type="password" name="password" required autocomplete="current-password">
      </label>
      <button class="btn btn-primary btn-block" type="submit">Entrar</button>
      <a class="back-link" href="/">← Voltar para o portal</a>
    </form>
  </div>`;
  return adminLayout('Entrar', content, null, null);
}

function dashboard(stats, recent, csrf) {
  const content = `
  <h1>Dashboard</h1>
  <div class="stat-grid">
    <div class="stat"><strong>${stats.news}</strong><span>Notícias publicadas</span></div>
    <div class="stat"><strong>${stats.drafts}</strong><span>Rascunhos</span></div>
    <div class="stat"><strong>${stats.sponsors}</strong><span>Patrocinadores</span></div>
    <div class="stat"><strong>${stats.photos}</strong><span>Fotos na galeria</span></div>
    <div class="stat"><strong>${stats.views.toLocaleString('pt-BR')}</strong><span>Visualizações totais</span></div>
  </div>
  <div class="panel-row">
    <div class="panel">
      <div class="panel-head">
        <h2>Últimas notícias</h2>
        <a class="btn btn-primary btn-sm" href="/admin/noticias/nova">+ Nova notícia</a>
      </div>
      <table>
        <thead><tr><th>Título</th><th>Editoria</th><th>Status</th><th>Data</th><th></th></tr></thead>
        <tbody>
          ${recent.map((n) => `
          <tr>
            <td>${esc(n.title)}</td>
            <td>${esc(n.category_name || '—')}</td>
            <td><span class="tag ${n.published ? 'tag-ok' : 'tag-draft'}">${n.published ? 'Publicada' : 'Rascunho'}</span></td>
            <td>${esc(n.created_at)}</td>
            <td><a class="btn-link" href="/admin/noticias/${n.id}/editar">editar</a></td>
          </tr>`).join('') || '<tr><td colspan="5">Nenhuma notícia ainda.</td></tr>'}
        </tbody>
      </table>
    </div>
  </div>`;
  return adminLayout('Dashboard', content, csrf, null);
}

function newsList(items, csrf) {
  const content = `
  <div class="panel-head">
    <h1>Notícias</h1>
    <a class="btn btn-primary" href="/admin/noticias/nova">+ Nova notícia</a>
  </div>
  <div class="panel">
    <table>
      <thead><tr><th>Título</th><th>Editoria</th><th>Destaque</th><th>Status</th><th>Views</th><th>Ações</th></tr></thead>
      <tbody>
        ${items.map((n) => `
        <tr>
          <td>${esc(n.title)}</td>
          <td>${esc(n.category_name || '—')}</td>
          <td>${n.featured ? '⭐' : ''}</td>
          <td><span class="tag ${n.published ? 'tag-ok' : 'tag-draft'}">${n.published ? 'Publicada' : 'Rascunho'}</span></td>
          <td>${n.views}</td>
          <td class="actions">
            <a class="btn-link" href="/noticia/${esc(n.slug)}" target="_blank">ver</a>
            <a class="btn-link" href="/admin/noticias/${n.id}/editar">editar</a>
            <form method="post" action="/admin/noticias/${n.id}/excluir" class="inline" data-confirm="Excluir esta notícia?">
              <input type="hidden" name="_csrf" value="${esc(csrf)}">
              <button class="btn-link danger" type="submit">excluir</button>
            </form>
          </td>
        </tr>`).join('') || '<tr><td colspan="6">Nenhuma notícia. Clique em “Nova notícia”.</td></tr>'}
      </tbody>
    </table>
  </div>`;
  return adminLayout('Notícias', content, csrf, null);
}

function newsForm(item, categories, csrf) {
  const isNew = !item.id;
  let currentPhotos = [];
  try { currentPhotos = JSON.parse(item.photos || '[]'); } catch { currentPhotos = []; }
  if (!Array.isArray(currentPhotos)) currentPhotos = [];
  const content = `
  <h1>${isNew ? 'Nova notícia' : 'Editar notícia'}</h1>
  <form class="panel form" method="post" action="${isNew ? '/admin/noticias' : `/admin/noticias/${item.id}/editar`}" enctype="multipart/form-data">
    <input type="hidden" name="_csrf" value="${esc(csrf)}">
    <div class="form-grid">
      <label class="span2">Título *
        <input type="text" name="title" required maxlength="200" value="${esc(item.title)}">
      </label>
      <label>Editoria
        <select name="category_id">
          <option value="">— Sem editoria —</option>
          ${categories.map((c) => `<option value="${c.id}" ${item.category_id === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}
        </select>
      </label>
      <label>Autor
        <input type="text" name="author" maxlength="100" value="${esc(item.author || 'Agência Bragança')}">
      </label>
      <label class="span2">Subtítulo
        <input type="text" name="subtitle" maxlength="300" value="${esc(item.subtitle)}">
      </label>
      <label class="span2">Conteúdo *
        <textarea name="content" rows="12" required>${esc(item.content)}</textarea>
        <small>Parágrafos separados por linha em branco. Aceita tags básicas: &lt;p&gt;, &lt;strong&gt;, &lt;em&gt;, &lt;h3&gt;, &lt;ul&gt;, &lt;li&gt;.</small>
      </label>
      <label>Imagem (JPG, PNG, WEBP ou SVG — máx. 8 MB)
        <input type="file" name="image" accept="image/*">
      </label>
      <label class="span2">Video — link do YouTube (opcional)
        <input type="url" name="video_url" placeholder="https://www.youtube.com/watch?v=..." value="${esc(item.video_url || '')}">
        <small>Cole o link do vídeo; o player aparece na página da matéria.</small>
      </label>
      <label class="span2">Fotos extras da matéria (pode escolher as várias; JPG, PNG ou WEBP — máx. 8 MB cada)
        <input type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple>
        <small>As fotos extras aparecem como galeria dentro da matéria.</small>
      </label>
      <div class="checks">
        <label class="check"><input type="checkbox" name="published" value="1" ${item.published ? 'checked' : ''}> Publicada</label>
        <label class="check"><input type="checkbox" name="featured" value="1" ${item.featured ? 'checked' : ''}> ⭐ Destaque na capa</label>
      </div>
    </div>
    ${item.image ? `<div class="current-img"><img src="${esc(item.image)}" alt=""><small>Imagem atual (envie um novo arquivo para substituir)</small></div>` : ''}
    ${currentPhotos.length ? `
    <div class="current-photos">
      ${currentPhotos.map((p, i) => `
      <label class="photo-remove">
        <input type="checkbox" name="remove_photo" value="${i}">
        <img src="${esc(p)}" alt="Foto extra ${i + 1}">
        <small>marcar para remover</small>
      </label>`).join('')}
    </div>
    <small>Fotos extras atuais: marque a caixinha de cada uma que deseja remover e clique em Salvar.</small>` : ''}
    <div class="form-actions">
      <button class="btn btn-primary" type="submit">Salvar</button>
      <a class="btn btn-outline" href="/admin/noticias">Cancelar</a>
    </div>
  </form>`;
  return adminLayout(isNew ? 'Nova notícia' : 'Editar notícia', content, csrf, null);
}

function categoriesList(items, csrf) {
  const content = `
  <h1>Editorias (abas de notícias)</h1>
  <div class="panel-row">
    <div class="panel">
      <table>
        <thead><tr><th>Nome</th><th>Slug</th><th>Ordem</th><th>Ações</th></tr></thead>
        <tbody>
          ${items.map((c) => `
          <tr>
            <td>${esc(c.name)}</td>
            <td><code>${esc(c.slug)}</code></td>
            <td>${c.position}</td>
            <td class="actions">
              <form method="post" action="/admin/editorias/${c.id}/excluir" class="inline" data-confirm="Excluir esta editoria? As notícias ficarão sem editoria.">
                <input type="hidden" name="_csrf" value="${esc(csrf)}">
                <button class="btn-link danger" type="submit">excluir</button>
              </form>
            </td>
          </tr>`).join('')}
        </tbody>
      </table>
    </div>
    <form class="panel form" method="post" action="/admin/editorias">
      <input type="hidden" name="_csrf" value="${esc(csrf)}">
      <h2>Nova editoria</h2>
      <label>Nome *<input type="text" name="name" required maxlength="60"></label>
      <label>Ordem<input type="number" name="position" value="${items.length + 1}" min="1"></label>
      <button class="btn btn-primary" type="submit">Adicionar</button>
    </form>
  </div>`;
  return adminLayout('Editorias', content, csrf, null);
}

function sponsorsList(items, csrf) {
  const content = `
  <div class="panel-head">
    <h1>Patrocinadores</h1>
  </div>
  <div class="panel-row">
    <div class="panel panel-grow">
      <table>
        <thead><tr><th>Logo</th><th>Nome</th><th>Link</th><th>Status</th><th>Ordem</th><th>Ações</th></tr></thead>
        <tbody>
          ${items.map((s) => `
          <tr>
            <td>${s.image ? `<img class="thumb" src="${esc(s.image)}" alt="">` : '—'}</td>
            <td>${esc(s.name)}</td>
            <td>${s.link ? `<a href="${esc(s.link)}" target="_blank" rel="noopener">link ↗</a>` : '—'}</td>
            <td><span class="tag ${s.active ? 'tag-ok' : 'tag-draft'}">${s.active ? 'Ativo' : 'Inativo'}</span></td>
            <td>${s.position}</td>
            <td class="actions">
              <a class="btn-link" href="/admin/patrocinadores/${s.id}/editar">editar</a>
              <form method="post" action="/admin/patrocinadores/${s.id}/excluir" class="inline" data-confirm="Excluir este patrocinador?">
                <input type="hidden" name="_csrf" value="${esc(csrf)}">
                <button class="btn-link danger" type="submit">excluir</button>
              </form>
            </td>
          </tr>`).join('') || '<tr><td colspan="6">Nenhum patrocinador ainda.</td></tr>'}
        </tbody>
      </table>
    </div>
    <form class="panel form" method="post" action="/admin/patrocinadores" enctype="multipart/form-data">
      <input type="hidden" name="_csrf" value="${esc(csrf)}">
      <h2>Novo patrocinador</h2>
      <label>Nome *<input type="text" name="name" required maxlength="100"></label>
      <label>Logo (PNG, JPG, SVG)<input type="file" name="image" accept="image/*"></label>
      <label>Link (site do patrocinador)<input type="url" name="link" placeholder="https://"></label>
      <label>Ordem<input type="number" name="position" value="${items.length + 1}" min="1"></label>
      <label class="check"><input type="checkbox" name="active" value="1" checked> Ativo (aparece no portal)</label>
      <button class="btn btn-primary" type="submit">Adicionar</button>
    </form>
  </div>`;
  return adminLayout('Patrocinadores', content, csrf, null);
}

function sponsorForm(item, csrf) {
  const content = `
  <h1>Editar patrocinador</h1>
  <form class="panel form" method="post" action="/admin/patrocinadores/${item.id}/editar" enctype="multipart/form-data">
    <input type="hidden" name="_csrf" value="${esc(csrf)}">
    <label>Nome *<input type="text" name="name" required maxlength="100" value="${esc(item.name)}"></label>
    <label>Logo (deixe vazio para manter a atual)<input type="file" name="image" accept="image/*"></label>
    <label>Link<input type="url" name="link" value="${esc(item.link)}" placeholder="https://"></label>
    <label>Ordem<input type="number" name="position" value="${item.position}" min="1"></label>
    <label class="check"><input type="checkbox" name="active" value="1" ${item.active ? 'checked' : ''}> Ativo</label>
    ${item.image ? `<div class="current-img"><img src="${esc(item.image)}" alt=""><small>Logo atual</small></div>` : ''}
    <div class="form-actions">
      <button class="btn btn-primary" type="submit">Salvar</button>
      <a class="btn btn-outline" href="/admin/patrocinadores">Cancelar</a>
    </div>
  </form>`;
  return adminLayout('Editar patrocinador', content, csrf, null);
}

function galleryList(items, csrf) {
  const content = `
  <h1>Galeria de fotos</h1>
  <div class="panel-row">
    <div class="panel panel-grow">
      <div class="admin-gallery">
        ${items.map((p) => `
        <div class="admin-photo">
          <img src="${esc(p.image)}" alt="${esc(p.title)}">
          <div class="admin-photo-info">
            <span>${esc(p.title)}</span>
            <form method="post" action="/admin/galeria/${p.id}/excluir" data-confirm="Excluir esta foto?">
              <input type="hidden" name="_csrf" value="${esc(csrf)}">
              <button class="btn-link danger" type="submit">excluir</button>
            </form>
          </div>
        </div>`).join('') || '<p>Nenhuma foto ainda.</p>'}
      </div>
    </div>
    <form class="panel form" method="post" action="/admin/galeria" enctype="multipart/form-data">
      <input type="hidden" name="_csrf" value="${esc(csrf)}">
      <h2>Enviar foto</h2>
      <label>Título<input type="text" name="title" maxlength="120"></label>
      <label>Arquivo *<input type="file" name="image" accept="image/*" required></label>
      <button class="btn btn-primary" type="submit">Enviar</button>
    </form>
  </div>`;
  return adminLayout('Galeria', content, csrf, null);
}

function radioPage(settings, csrf) {
  const content = `
  <h1>Rádio ao vivo</h1>
  <form class="panel form" method="post" action="/admin/radio">
    <input type="hidden" name="_csrf" value="${esc(csrf)}">
    <label class="check"><input type="checkbox" name="radio_enabled" value="1" ${settings.radio_enabled === '1' ? 'checked' : ''}> Exibir player da rádio no portal</label>
    <label>Nome da rádio (aparece no player)
      <input type="text" name="radio_name" maxlength="100" value="${esc(settings.radio_name)}">
    </label>
    <label>URL do streaming *
      <input type="url" name="radio_url" required value="${esc(settings.radio_url)}" placeholder="https://servidor:porta/stream">
      <small>Cole aqui o link do streaming (Icecast, Shoutcast, Zeno.FM, Azuracast etc.). Ex.: https://stream.exemplo.com.br/stream</small>
    </label>
    <div class="form-actions">
      <button class="btn btn-primary" type="submit">Salvar</button>
      <button class="btn btn-outline" type="button" id="testStream" data-url="${esc(settings.radio_url)}">▶ Testar áudio</button>
    </div>
  </form>
  <div class="panel">
    <h2>Como obter a URL do streaming</h2>
    <p class="muted">Quem fornece a rádio (ex.: Rádio Bragança PA, Zeno.FM, Azuracast, Shoutcast) tem um endereço direto do áudio, geralmente terminado em <code>/stream</code>, <code>/;stream.mp3</code> ou <code>/radio.mp3</code>. Copie esse endereço e cole acima. Se tiver dúvida, peça o "link do streaming" ao provedor da rádio.</p>
  </div>`;
  return adminLayout('Rádio', content, csrf, null);
}

function settingsPage(settings, csrf, user) {
  const content = `
  <h1>Configurações do portal</h1>
  <div class="panel-row">
    <form class="panel form panel-grow" method="post" action="/admin/config" enctype="multipart/form-data">
      <input type="hidden" name="_csrf" value="${esc(csrf)}">
      <h2>Identidade</h2>
      <label>Nome do portal<input type="text" name="site_name" maxlength="80" value="${esc(settings.site_name)}"></label>
      <label>Logomarca (PNG, JPG, WEBP ou SVG — aparece no topo, no rodapé e no ícone da aba)
        <input type="file" name="logo" accept="image/*">
      </label>
      ${settings.site_logo ? `<p class="muted">Logo atual: <a href="${esc(settings.site_logo)}" target="_blank">ver imagem</a></p>
      <label class="check"><input type="checkbox" name="remove_logo" value="1"> Remover logomarca atual</label>` : '<p class="muted">Nenhuma logomarca definida — o portal usa as iniciais do nome.</p>'}
      <h2>Aparência (cores do portal)</h2>
      <label>Tema pronto
        <select id="themePreset">
          <option value="">— Escolher um tema —</option>
          <option value="padrao">Padrão (vermelho notícias)</option>
          <option value="verde">Verde Bragança/PA 🟢</option>
          <option value="natal">Natal 🎄</option>
          <option value="azul">Azul</option>
          <option value="roxo">Roxo</option>
          <option value="laranja">Laranja</option>
        </select>
      </label>
      <label>Cor principal (títulos, links e botões)
        <input type="color" name="theme_primary" id="themePrimary" value="${esc(settings.theme_primary)}">
      </label>
      <label>Cor escura (barra do topo)
        <input type="color" name="theme_dark" id="themeDark" value="${esc(settings.theme_dark)}">
      </label>
      <p class="muted">Escolha um tema pronto ou personalize as duas cores. A mudança aparece no portal na hora (depois de salvar).</p>
      <label>Slogan<input type="text" name="site_slogan" maxlength="140" value="${esc(settings.site_slogan)}"></label>
      <label>Sobre o portal (aparece no rodapé)
        <textarea name="about" rows="4">${esc(settings.about)}</textarea>
      </label>
      <h2>Redes e contato</h2>
      <label>Instagram (URL)<input type="url" name="instagram" value="${esc(settings.instagram)}" placeholder="https://www.instagram.com/…"></label>
      <label>Facebook (URL)<input type="url" name="facebook" value="${esc(settings.facebook)}" placeholder="https://www.facebook.com/…"></label>
      <label>WhatsApp (só números com DDI, ex.: 5591999999999)<input type="text" name="whatsapp" value="${esc(settings.whatsapp)}"></label>
      <button class="btn btn-primary" type="submit">Salvar configurações</button>
    </form>
    <form class="panel form" method="post" action="/admin/config/senha">
      <input type="hidden" name="_csrf" value="${esc(csrf)}">
      <h2>Trocar senha do admin</h2>
      <label>Senha atual<input type="password" name="current" required autocomplete="current-password"></label>
      <label>Nova senha (mín. 8 caracteres)<input type="password" name="password" required minlength="8" autocomplete="new-password"></label>
      <label>Confirmar nova senha<input type="password" name="confirm" required minlength="8" autocomplete="new-password"></label>
      <button class="btn btn-primary" type="submit">Alterar senha</button>
    </form>
  </div>`;
  return adminLayout('Configurações', content, csrf, null);
}

module.exports = { loginPage, dashboard, newsList, newsForm, categoriesList, sponsorsList, sponsorForm, galleryList, radioPage, settingsPage };
