'use strict';

// Confirmação antes de ações destrutivas
document.querySelectorAll('form[data-confirm]').forEach((form) => {
  form.addEventListener('submit', (e) => {
    if (!window.confirm(form.dataset.confirm)) e.preventDefault();
  });
});

// Testar streaming da rádio no painel
const testBtn = document.getElementById('testStream');
if (testBtn) {
  testBtn.addEventListener('click', () => {
    const url = testBtn.dataset.url;
    if (!url) {
      window.alert('Salve uma URL de streaming primeiro.');
      return;
    }
    let player = document.getElementById('streamTest');
    if (!player) {
      player = document.createElement('audio');
      player.id = 'streamTest';
      player.controls = true;
      player.style.marginTop = '12px';
      testBtn.parentElement.appendChild(player);
    }
    player.src = url;
    player.play().catch(() => window.alert('Não foi possível tocar este streaming. Confira a URL.'));
  });
}
