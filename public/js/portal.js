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
