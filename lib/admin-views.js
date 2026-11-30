'use strict';

const { esc, initials } = require('./util');
const { getSetting } = require('./db');

function adminBrandMark() {
  const siteName = getSetting('site_name') || 'Portal Premium';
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
    <a class="admin-brand" href="/admin">${adminBrandMark()} Painel <strong>${esc(getSetting('site_name') || 'Portal Premium')}</strong></a>
    <nav class="admin-nav">
      <a href="/admin" class="">Dashboard</a>
      <a href="/admin/noticias">Notícias</a>
      <a href="/admin/editorias">Editorias</a>
      <a href="/admin/patrocinadores">Patrocinadores</a>
      <a href="/admin/galeria">Galeria</a>
      <a href="/admin/videos">Vídeos</a>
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
  const siteName = getSetting('site_name') || 'Portal Premium';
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
    <div class="stat"><strong>${stats.videos}</strong><span>Vídeos na galeria</span></div>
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
            <a class="btn-link" href="/admin/noticias/${n.id}/divulgar" title="Post pronto para WhatsApp, Facebook e Instagram">📢 divulgar</a>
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
  let content = `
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
        <input type="text" name="author" maxlength="100" value="${esc(item.author || 'Redação')}">
      </label>
      <label class="span2">Subtítulo
        <input type="text" name="subtitle" maxlength="300" value="${esc(item.subtitle)}">
      </label>
      <label class="span2">Conteúdo *
        <div class="editor-toolbar">
          <button type="button" class="tb-btn" data-edit="strong" title="Negrito"><strong>B</strong></button>
          <button type="button" class="tb-btn" data-edit="em" title="Itálico"><em>I</em></button>
          <button type="button" class="tb-btn" data-edit="h3" title="Título de seção">Título</button>
          <button type="button" class="tb-btn" data-edit="quote" title="Citação">“ Aspas</button>
          <button type="button" class="tb-btn" data-edit="link" title="Inserir link">🔗 Link</button>
          <button type="button" class="tb-btn" data-edit="list" title="Lista de itens">• Lista</button>
          <button type="button" class="tb-btn tb-magic" data-edit="paragraphs" title="Transforma texto puro em parágrafos formatados">✨ Texto limpo → matéria</button>
        </div>
        <textarea name="content" rows="12" required>${esc(item.content)}</textarea>
        <small>Selecione uma palavra e clique num botão para formatar. Escreveu o texto puro, sem formatar? Clique em “✨ Texto limpo → matéria”: ele cria todos os parágrafos automaticamente.</small>
      </label>
      <label>Imagem (JPG, PNG ou WEBP — máx. 15 MB; foto de iPhone precisa estar em “Mais compatível”)
        <input type="file" name="image" accept="image/*">
      </label>
      <label class="span2">Video — link do YouTube, Vimeo, Facebook, TikTok ou Google Drive (opcional)
        <input type="url" name="video_url" placeholder="https://www.youtube.com/watch?v=..." value="${esc(item.video_url || '')}">
        <small>Cole o link do vídeo; o player aparece na página da matéria. No Google Drive: clique com o botão direito no arquivo → Compartilhar → “Qualquer pessoa com o link”.</small>
      </label>
      <label class="span2">Fotos extras da matéria (pode escolher as várias; JPG, PNG ou WEBP — máx. 15 MB cada)
        <input type="file" name="photos" accept="image/jpeg,image/png,image/webp" multiple>
        <small>As fotos extras aparecem como galeria dentro da matéria. Foto de iPhone em formato HEIC não é aceita: em Ajustes › Câmera › Formatos, escolha “Mais compatível”.</small>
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
  content += `
  <script>
  (function () {
    var ta = document.querySelector('textarea[name="content"]');
    if (!ta) return;
    function sel() { return ta.value.slice(ta.selectionStart, ta.selectionEnd); }
    function wrap(open, close, fallback) {
      var s = ta.selectionStart, e = ta.selectionEnd;
      var chosen = ta.value.slice(s, e) || fallback;
      ta.setRangeText(open + chosen + close, s, e, 'end');
      ta.focus();
    }
    function listSelection() {
      var s = ta.selectionStart, e = ta.selectionEnd;
      var chosen = ta.value.slice(s, e) || 'primerio item\nsegundo item';
      var items = chosen.split('\n').map(function (x) { return x.trim(); }).filter(Boolean)
        .map(function (x) { return '  <li>' + x + '</li>'; });
      ta.setRangeText('<ul>\n' + items.join('\n') + '\n</ul>', s, e, 'end');
      ta.focus();
    }
    function toParagraphs() {
      var txt = ta.value;
      if (/<(p|h[1-6]|ul|ol|li|blockquote)\b/i.test(txt.replace(/&lt;[^&]*&gt;/g, ''))) {
        alert('Este texto já parece ter formatação. Use o botão “✨ Texto limpo → matéria” apenas em texto escrito à mão, sem código.');
        return;
      }
      var parts = txt.split(/\n\s*\n+/).map(function (x) {
        var t = x.trim();
        return t ? '<p>' + t.replace(/\n/g, '<br>') + '</p>' : '';
      }).filter(Boolean);
      if (!parts.length) return;
      ta.value = parts.join('\n\n');
      ta.focus();
    }
    Array.prototype.forEach.call(document.querySelectorAll('.editor-toolbar .tb-btn'), function (btn) {
      btn.addEventListener('click', function () {
        var t = btn.getAttribute('data-edit');
        if (t === 'paragraphs') return toParagraphs();
        if (t === 'list') return listSelection();
        if (t === 'strong') return wrap('<strong>', '</strong>', 'texto em negrito');
        if (t === 'em') return wrap('<em>', '</em>', 'texto em itálico');
        if (t === 'h3') return wrap('<h3>', '</h3>', 'Título da seção');
        if (t === 'quote') return wrap('<blockquote>', '</blockquote>', 'citação ou fala de entrevistado');
        if (t === 'link') {
          var url = prompt('Endereço do link (ex.: https://site.com):', 'https://');
          if (url) wrap('<a href="' + url + '">', '</a>', 'clique aqui');
          return;
        }
      });
    });
  })();
  </script>`;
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

function videosPage(items, csrf) {
  const content = `
  <h1>Galeria de vídeos</h1>
  <div class="panel-row">
    <div class="panel panel-grow">
      <div class="admin-videos">
        ${items.map((v) => `
        <div class="admin-video">
          <span class="video-provider">${esc(v.provider || 'Vídeo')}</span>
          <div class="admin-video-info">
            <a href="${esc(v.url)}" target="_blank" rel="noopener">${esc(v.title || v.url)}</a>
            <form method="post" action="/admin/videos/${v.id}/excluir" data-confirm="Excluir este vídeo da galeria?">
              <input type="hidden" name="_csrf" value="${esc(csrf)}">
              <button class="btn-link danger" type="submit">excluir</button>
            </form>
          </div>
        </div>`).join('') || '<p>Nenhum vídeo ainda. Adicione o primeiro ao lado. 📺</p>'}
      </div>
    </div>
    <form class="panel form" method="post" action="/admin/videos">
      <input type="hidden" name="_csrf" value="${esc(csrf)}">
      <h2>Adicionar vídeo</h2>
      <label>Título
        <input type="text" name="title" maxlength="200" placeholder="Ex.: Reportagem especial na ilha">
      </label>
      <label>Link do vídeo *
        <input type="url" name="url" required placeholder="YouTube, Vimeo, Facebook, TikTok ou Google Drive">
        <small>Aceita YouTube, Vimeo, Facebook, TikTok e Google Drive. No Drive: botão direito no arquivo → Compartilhar → “Qualquer pessoa com o link”.</small>
      </label>
      <button class="btn btn-primary" type="submit">Adicionar vídeo</button>
    </form>
  </div>`;
  return adminLayout('Vídeos', content, csrf, null);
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
      <h2>💰 Anúncios (página "Anuncie aqui")</h2>
      <p class="muted">Preços que aparecem na página <a href="/anuncie" target="_blank">/anuncie</a>. Escreva como quiser (ex.: "R$ 150/mês"). Deixe em branco para mostrar "Consulte-nos".</p>
      <label>Banner no topo<input type="text" name="ad_price_banner_topo" maxlength="60" value="${esc(settings.ad_price_banner_topo)}" placeholder="Ex.: R$ 200/mês"></label>
      <label>Banner lateral<input type="text" name="ad_price_banner_lateral" maxlength="60" value="${esc(settings.ad_price_banner_lateral)}" placeholder="Ex.: R$ 150/mês"></label>
      <label>Matéria patrocinada<input type="text" name="ad_price_materia" maxlength="60" value="${esc(settings.ad_price_materia)}" placeholder="Ex.: R$ 120 por matéria"></label>
      <label>Post nas redes sociais<input type="text" name="ad_price_social" maxlength="60" value="${esc(settings.ad_price_social)}" placeholder="Ex.: R$ 80 por post"></label>
      <button class="btn btn-primary" type="submit">Salvar configurações</button>
    </form>
    <div class="panel form">
      <h2>Cópia de segurança 🔒</h2>
      <p class="muted">Baixa um arquivo (.zip) com TODAS as matérias, fotos, vídeos e configurações salvas até agora. Guarde no seu computador ou Drive — especialmente antes das atualizações do portal.</p>
      <a class="btn btn-primary" href="/admin/config/backup">⬇️ Baixar cópia de segurança</a>
    </div>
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

function divulgacaoPage(item, pack, csrf) {
  const siteName = getSetting('site_name') || 'Portal Premium';
  const waHref = `https://wa.me/?text=${encodeURIComponent(pack.caption)}`;
  const fbHref = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(pack.url)}`;
  const instaHref = getSetting('instagram') || 'https://www.instagram.com/';
  const photoHref = item.image ? (item.image.startsWith('http') ? item.image : pack.origin + item.image) : '';
  const content = `
  <div class="panel-head">
    <h1>📢 Divulgação automática</h1>
    <a class="btn" href="/admin/noticias">← Voltar às notícias</a>
  </div>
  <div class="panel">
    <p class="muted">Matéria: <strong>${esc(item.title)}</strong>${item.published ? '' : ' <span class="tag tag-draft">Rascunho</span>'}</p>
    ${item.published ? '' : '<p class="muted">⚠️ Esta matéria ainda é rascunho. Publique antes de divulgar — o link só abre quando está publicada.</p>'}
    <p class="muted">O portal já preparou o post pronto com título, resumo, link e hashtags. Toque em um botão, confira e envie — leva segundos.</p>
  </div>
  <div class="panel-row">
    <div class="panel form panel-grow">
      <h2>📲 WhatsApp e Facebook (1 clique)</h2>
      <p><a class="btn btn-primary" style="background:#25d366;border-color:#25d366" href="${esc(waHref)}" target="_blank" rel="noopener">📲 Compartilhar no WhatsApp</a></p>
      <p><a class="btn btn-primary" style="background:#1877f2;border-color:#1877f2" href="${esc(fbHref)}" target="_blank" rel="noopener">📘 Compartilhar no Facebook</a></p>
      <p class="muted">Abrem direto com o texto e o link da matéria preenchidos. Só conferir e enviar.</p>
    </div>
    <div class="panel form panel-grow">
      <h2>📸 Instagram (3 passos rápidos)</h2>
      <p class="muted">O Instagram não deixa outros programas postar sozinhos, então o portal prepara tudo e você cola lá:</p>
      <label>Legenda pronta (toque em copiar)<textarea id="instaCaption" rows="7" readonly>${esc(pack.caption)}</textarea></label>
      <p>
        <button class="btn btn-primary" type="button" id="copyCaption">📋 Copiar legenda</button>
        ${photoHref ? ` <a class="btn" href="${esc(photoHref)}" download target="_blank">⬇️ Baixar a foto da matéria</a>` : ''}
        <a class="btn" href="${esc(instaHref)}" target="_blank" rel="noopener">📷 Abrir o Instagram</a>
      </p>
      <p class="muted">No Instagram: Novo post → escolha a foto baixada → cole a legenda → publique. (Se quiser story, use a mesma foto e o link na bio.)</p>
    </div>
  </div>
  <div class="panel">
    <h2>Visualização do post</h2>
    <pre id="postPreview" style="white-space:pre-wrap;background:#f7f7f8;border:1px solid #e5e5e8;border-radius:10px;padding:14px;font-size:14px;">${esc(pack.caption)}</pre>
  </div>
  <script>
    (function(){
      var b = document.getElementById('copyCaption');
      if (!b) return;
      b.addEventListener('click', function(){
        var t = document.getElementById('instaCaption');
        t.select(); t.setSelectionRange(0, 99999);
        var done = function(){ b.textContent = '✅ Legenda copiada!'; setTimeout(function(){ b.textContent = '📋 Copiar legenda'; }, 2500); };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t.value).then(done, function(){ document.execCommand('copy'); done(); });
        else { document.execCommand('copy'); done(); }
      });
    })();
  </script>`;
  return adminLayout('Divulgação', content, csrf, null);
}

module.exports = { loginPage, dashboard, newsList, newsForm, categoriesList, sponsorsList, sponsorForm, galleryList, videosPage, radioPage, settingsPage, divulgacaoPage };
