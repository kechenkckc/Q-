const previewImage = document.querySelector('#previewImage');
const previewDefault = document.querySelector('#previewDefault');
const uploadButton = document.querySelector('#uploadButton');
const resetButton = document.querySelector('#resetButton');
const sizeInput = document.querySelector('#sizeInput');
const sizeLabel = document.querySelector('#sizeLabel');
const topInput = document.querySelector('#topInput');
const loginInput = document.querySelector('#loginInput');
const modeButtons = [...document.querySelectorAll('.mode-button')];

let activeConfig;

function render(config) {
  activeConfig = config;
  const size = config.petSize || 180;
  sizeInput.value = size;
  sizeLabel.textContent = size;
  topInput.checked = Boolean(config.alwaysOnTop);
  loginInput.checked = Boolean(config.launchAtLogin);

  modeButtons.forEach((button) => {
    button.classList.toggle('active', button.dataset.mode === (config.interactionMode || 'wand'));
  });

  if (config.petSpriteSheetUrl || config.petImageUrl) {
    previewImage.src = `${config.petSpriteSheetUrl || config.petImageUrl}?v=${Date.now()}`;
    previewImage.classList.add('visible');
    previewDefault.classList.add('hidden');
  } else {
    previewImage.src = '../assets/cat-poses/default.png';
    previewImage.classList.add('visible');
    previewDefault.classList.add('hidden');
  }
}

uploadButton.addEventListener('click', async () => {
  render(await window.desktopPet.selectPetImage());
});

resetButton.addEventListener('click', async () => {
  render(await window.desktopPet.resetPet());
});

modeButtons.forEach((button) => {
  button.addEventListener('click', async () => {
    render(await window.desktopPet.updateConfig({ interactionMode: button.dataset.mode }));
  });
});

sizeInput.addEventListener('input', () => {
  sizeLabel.textContent = sizeInput.value;
});

sizeInput.addEventListener('change', async () => {
  render(await window.desktopPet.updateConfig({ petSize: Number(sizeInput.value) }));
});

topInput.addEventListener('change', async () => {
  render(await window.desktopPet.updateConfig({ alwaysOnTop: topInput.checked }));
});

loginInput.addEventListener('change', async () => {
  render(await window.desktopPet.updateConfig({ launchAtLogin: loginInput.checked }));
});

window.desktopPet.getConfig().then(render);
window.desktopPet.onConfigUpdated((config) => {
  if (JSON.stringify(config) !== JSON.stringify(activeConfig)) {
    render(config);
  }
});
