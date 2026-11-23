'use strict';

// Confirmação antes de ações destrutivas
document.querySelectorAll('form[data-confirm]').forEach((form) => {
  form.addEventListener('submit', (e) => {
    if (!window.confirm(form.dataset.confirm)) e.preventDefault();
  });
});

// Testar streaming da rádio no painel (tolerante: nem toda recusa de play() significa URL errada)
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
      player.style.width = '100%';
      testBtn.parentElement.appendChild(player);
    }
    let status = document.getElementById('streamTestStatus');
    if (!status) {
      status = document.createElement('div');
      status.id = 'streamTestStatus';
      status.className = 'muted';
      status.style.marginTop = '8px';
      testBtn.parentElement.appendChild(status);
    }
    let done = false;
    const finishOk = () => {
      if (done) return;
      done = true;
      status.innerHTML = '✅ <strong>Tocando!</strong> A rádio está funcionando. Ajuste o volume no player acima.';
    };
    const finishFail = (msg) => {
      if (done) return;
      done = true;
      status.innerHTML = '⚠️ ' + msg +
        '<br>Dica: cole a URL numa aba nova do navegador. Se tocar lá, a rádio está boa — pode salvar normalmente.';
      try { player.pause(); } catch (e) {}
    };
    player.onplaying = finishOk;
    player.onerror = () => finishFail('O navegador não conseguiu conectar ao streaming (' + url + ').');
    status.textContent = 'Conectando à rádio… aguarde uns segundos.';
    player.src = url;
    player.load();
    const p = player.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // iOS/Safari às vezes recusa o primeiro play automático antes de carregar; dá-se a chance de iniciar
        setTimeout(() => finishFail('O toque automático não começou. Toque no ▶ (play) do player acima para ouvir.'), 3000);
      });
    }
    setTimeout(() => {
      if (!done) finishFail('A conexão demorou mais de 15 segundos.');
    }, 15000);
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
