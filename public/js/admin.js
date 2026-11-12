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

// Temas de cores prontos para o portal
const THEME_PRESETS = {
  padrao: ['#c4170c', '#9a120a'],
  verde: ['#00713c', '#00492a'],
  natal: ['#0a7a3c', '#8a0f18'],
  azul: ['#0a58ca', '#083b8f'],
  roxo: ['#6a1b9a', '#45156b'],
  laranja: ['#e65100', '#9c3800'],
};
const themePreset = document.getElementById('themePreset');
if (themePreset) {
  themePreset.addEventListener('change', () => {
    const preset = THEME_PRESETS[themePreset.value];
    if (!preset) return;
    document.getElementById('themePrimary').value = preset[0];
    document.getElementById('themeDark').value = preset[1];
  });
}
