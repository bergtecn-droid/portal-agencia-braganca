'use strict';

/* Portal — Agência Bragança */

// Reveal on scroll
const observer = new IntersectionObserver((entries) => {
  entries.forEach((e) => {
    if (e.isIntersecting) {
      e.target.classList.add('visible');
      observer.unobserve(e.target);
    }
  });
}, { threshold: 0.12 });
document.querySelectorAll('.reveal').forEach((el) => observer.observe(el));

// Share buttons
const copyBtn = document.getElementById('copyLink');
if (copyBtn) {
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      copyBtn.textContent = 'Link copiado ✓';
      setTimeout(() => (copyBtn.textContent = 'Copiar link'), 2200);
    } catch {
      copyBtn.textContent = 'Copie da barra de endereço';
    }
  });
}
const shareFb = document.getElementById('shareFb');
if (shareFb) shareFb.href = `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(window.location.href)}`;

// Radio player
const bar = document.getElementById('radioBar');
if (bar) {
  const audio = document.getElementById('radioAudio');
  const playBtn = document.getElementById('radioPlay');
  const icon = document.getElementById('radioIcon');
  const status = document.getElementById('radioStatus');
  const volume = document.getElementById('radioVolume');

  const setStatus = (text, playing) => {
    status.textContent = `${playing ? '' : ''}${text}`;
    status.classList.toggle('playing', !!playing);
  };

  playBtn.addEventListener('click', () => {
    if (audio.paused) {
      audio.volume = volume.value / 100;
      setStatus('Conectando…', false);
      audio.play().then(() => {
        playBtn.classList.add('playing');
        playBtn.setAttribute('aria-pressed', 'true');
        icon.textContent = '❚❚';
        setStatus('AO VIVO — tocando agora', true);
      }).catch(() => {
        setStatus('Não foi possível conectar. Verifique a URL do streaming no painel.', false);
      });
    } else {
      audio.pause();
      playBtn.classList.remove('playing');
      playBtn.setAttribute('aria-pressed', 'false');
      icon.textContent = '▶';
      setStatus('Pausado — toque para ouvir', false);
    }
  });

  audio.addEventListener('error', () => {
    if (!audio.paused) setStatus('Falha na transmissão. Tente novamente mais tarde.', false);
  });

  audio.addEventListener('waiting', () => setStatus('Conectando…', false));
  audio.addEventListener('playing', () => {
    playBtn.classList.add('playing');
    icon.textContent = '❚❚';
    setStatus('AO VIVO — tocando agora', true);
  });

  volume.addEventListener('input', () => {
    audio.volume = volume.value / 100;
  });
}

// Galeria de fotos da matéria (visualizador simples)
(function initArticleGallery() {
  const thumbs = Array.from(document.querySelectorAll('.gallery-thumb'));
  if (!thumbs.length) return;
  const box = document.createElement('div');
  box.id = 'galleryLightbox';
  box.innerHTML = `
    <button type="button" class="lb-btn lb-close" aria-label="Fechar">✕</button>
    <button type="button" class="lb-btn lb-prev" aria-label="Anterior">‹</button>
    <img src="" alt="Foto ampliada da matéria">
    <button type="button" class="lb-btn lb-next" aria-label="Próxima">›</button>`;
  document.body.appendChild(box);
  const img = box.querySelector('img');
  let current = 0;
  const show = (i) => {
    current = (i + thumbs.length) % thumbs.length;
    img.src = thumbs[current].getAttribute('src');
    box.classList.add('open');
  };
  const close = () => { box.classList.remove('open'); img.src = ''; };
  thumbs.forEach((t, i) => t.addEventListener('click', () => show(i)));
  box.querySelector('.lb-close').addEventListener('click', close);
  box.querySelector('.lb-prev').addEventListener('click', () => show(current - 1));
  box.querySelector('.lb-next').addEventListener('click', () => show(current + 1));
  document.addEventListener('keydown', (e) => {
    if (!box.classList.contains('open')) return;
    if (e.key === 'Escape') close();
    if (e.key === 'ArrowLeft') show(current - 1);
    if (e.key === 'ArrowRight') show(current + 1);
  });
  box.addEventListener('click', (e) => { if (e.target === box) close(); });
})();
