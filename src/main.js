const { app, BrowserWindow, ipcMain, dialog, Menu, Tray, nativeImage, screen } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const userData = app.getPath('userData');
const configPath = path.join(userData, 'config.json');
const WINDOW_PAD = 96;

let petWindow;
let settingsWindow;
let tray;
let config = {
  petImage: '',
  petSpriteSheet: '',
  petSize: 180,
  interactionMode: 'pet',
  alwaysOnTop: true,
  launchAtLogin: false
};

const text = {
  app: '\u5e03\u5076\u732b\u684c\u5ba0',
  settings: '\u5e03\u5076\u732b\u684c\u5ba0\u8bbe\u7f6e',
  openSettings: '\u6253\u5f00\u8bbe\u7f6e',
  petMode: '\u6478\u6478\u6a21\u5f0f',
  wandMode: '\u9017\u732b\u68d2\u6a21\u5f0f',
  shyMode: '\u5bb3\u7f9e\u8eb2\u907f',
  alwaysOnTop: '\u603b\u5728\u6700\u524d',
  exit: '\u9000\u51fa',
  chooseImage: '\u9009\u62e9\u684c\u5ba0\u56fe\u7247'
};

function loadConfig() {
  try {
    if (fs.existsSync(configPath)) {
      config = { ...config, ...JSON.parse(fs.readFileSync(configPath, 'utf8')) };
      config.petSpriteSheet = '';
      config.petImage = '';
      config.interactionMode = 'pet';
      saveConfig();
    }
  } catch {
    saveConfig();
  }
}

function saveConfig() {
  fs.mkdirSync(userData, { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
}

function makeIcon() {
  if (process.platform === 'darwin') {
    const macIcon = nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'trayTemplate.png'));
    if (!macIcon.isEmpty()) {
      macIcon.setTemplateImage(true);
      return macIcon;
    }
  }

  const iconPath = path.join(__dirname, '..', 'assets', 'tray.ico');
  const image = nativeImage.createFromPath(iconPath);
  if (!image.isEmpty()) {
    return image.resize({ width: 16, height: 16 });
  }
  return nativeImage.createFromPath(path.join(__dirname, '..', 'assets', 'icon.ico')).resize({ width: 16, height: 16 });
}

function getPetUrl() {
  if (config.petImage && fs.existsSync(config.petImage)) {
    return `file://${config.petImage.replace(/\\/g, '/')}`;
  }
  return '';
}

function getSpriteSheetUrl() {
  return '';
}

function petWindowSize(size) {
  return {
    width: size + WINDOW_PAD * 2,
    height: size + WINDOW_PAD * 2
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function createPetWindow() {
  const display = screen.getPrimaryDisplay().workArea;
  const size = Number(config.petSize) || 180;
  const windowSize = petWindowSize(size);

  petWindow = new BrowserWindow({
    width: windowSize.width,
    height: windowSize.height,
    x: display.x + display.width - windowSize.width - 8,
    y: display.y + display.height - windowSize.height - 8,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    resizable: false,
    hasShadow: false,
    paintWhenInitiallyHidden: true,
    skipTaskbar: true,
    alwaysOnTop: config.alwaysOnTop,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  petWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  petWindow.setAlwaysOnTop(config.alwaysOnTop, 'screen-saver');
  petWindow.setBackgroundColor('#00000000');
  petWindow.loadFile(path.join(__dirname, 'pet.html'));
}

function createSettingsWindow() {
  if (settingsWindow && !settingsWindow.isDestroyed()) {
    settingsWindow.focus();
    return;
  }

  settingsWindow = new BrowserWindow({
    width: 540,
    height: 700,
    minWidth: 460,
    minHeight: 620,
    title: text.settings,
    backgroundColor: '#f4f0e8',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  settingsWindow.loadFile(path.join(__dirname, 'settings.html'));
  settingsWindow.on('closed', () => {
    settingsWindow = null;
  });
}

function createTray() {
  if (tray && !tray.isDestroyed()) {
    tray.destroy();
  }
  tray = new Tray(makeIcon());
  tray.setToolTip(text.app);
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: text.openSettings, click: createSettingsWindow },
    { type: 'separator' },
    modeItem(text.wandMode, 'wand'),
    modeItem(text.petMode, 'pet'),
    modeItem(text.shyMode, 'shy'),
    { type: 'separator' },
    {
      label: text.alwaysOnTop,
      type: 'checkbox',
      checked: config.alwaysOnTop,
      click: (item) => {
        config.alwaysOnTop = item.checked;
        saveConfig();
        petWindow?.setAlwaysOnTop(config.alwaysOnTop, 'screen-saver');
        broadcastConfig();
      }
    },
    { label: text.exit, click: () => app.quit() }
  ]));
  tray.on('click', createSettingsWindow);
}

function modeItem(label, mode) {
  return {
    label,
    type: 'radio',
    checked: config.interactionMode === mode,
    click: () => {
      config.interactionMode = mode;
      saveConfig();
      broadcastConfig();
      createTray();
    }
  };
}

function publicConfig() {
  return {
    ...config,
    petImageUrl: getPetUrl(),
    petSpriteSheetUrl: getSpriteSheetUrl()
  };
}

function broadcastConfig() {
  const next = publicConfig();
  petWindow?.webContents.send('config-updated', next);
  settingsWindow?.webContents.send('config-updated', next);
}

app.whenReady().then(() => {
  loadConfig();
  app.setLoginItemSettings({ openAtLogin: config.launchAtLogin });
  createPetWindow();
  createSettingsWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createPetWindow();
    }
    createSettingsWindow();
  });
});

app.on('window-all-closed', () => {});

ipcMain.handle('get-config', () => publicConfig());

ipcMain.handle('open-settings', () => {
  createSettingsWindow();
});

ipcMain.handle('select-pet-image', async () => {
  const result = await dialog.showOpenDialog(settingsWindow || petWindow, {
    title: text.chooseImage,
    properties: ['openFile'],
    filters: [
      { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }
    ]
  });

  if (result.canceled || !result.filePaths[0]) {
    return publicConfig();
  }

  const source = result.filePaths[0];
  const extension = path.extname(source).toLowerCase() || '.png';
  const destination = path.join(userData, `custom-pet${extension}`);
  fs.copyFileSync(source, destination);
  config.petImage = destination;
  saveConfig();
  broadcastConfig();
  return publicConfig();
});

ipcMain.handle('select-pet-sprite-sheet', async () => {
  const result = await dialog.showOpenDialog(settingsWindow || petWindow, {
    title: '\u9009\u62e9\u767d\u732b\u52a8\u4f5c\u56fe',
    properties: ['openFile'],
    filters: [
      { name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp'] }
    ]
  });

  if (result.canceled || !result.filePaths[0]) {
    return publicConfig();
  }

  const source = result.filePaths[0];
  const extension = path.extname(source).toLowerCase() || '.png';
  const destination = path.join(userData, `custom-cat-sheet${extension}`);
  fs.copyFileSync(source, destination);
  config.petSpriteSheet = destination;
  saveConfig();
  broadcastConfig();
  return publicConfig();
});

ipcMain.handle('update-config', (_event, patch) => {
  const allowed = {};
  if (typeof patch.petSize === 'number') {
    allowed.petSize = Math.min(340, Math.max(96, Math.round(patch.petSize)));
  }
  if (typeof patch.alwaysOnTop === 'boolean') {
    allowed.alwaysOnTop = patch.alwaysOnTop;
  }
  if (typeof patch.launchAtLogin === 'boolean') {
    allowed.launchAtLogin = patch.launchAtLogin;
    app.setLoginItemSettings({ openAtLogin: patch.launchAtLogin });
  }
  if (['wand', 'pet', 'shy'].includes(patch.interactionMode)) {
    allowed.interactionMode = patch.interactionMode;
  }

  config = { ...config, ...allowed };
  saveConfig();

  if (typeof allowed.petSize === 'number') {
    const nextSize = petWindowSize(allowed.petSize);
    petWindow?.setSize(nextSize.width, nextSize.height);
  }
  if (typeof allowed.alwaysOnTop === 'boolean') {
    petWindow?.setAlwaysOnTop(allowed.alwaysOnTop, 'screen-saver');
  }

  if (allowed.interactionMode) {
    createTray();
  }

  broadcastConfig();
  return publicConfig();
});

ipcMain.handle('reset-pet', () => {
  config.petImage = '';
  config.petSpriteSheet = '';
  saveConfig();
  broadcastConfig();
  return publicConfig();
});

ipcMain.on('move-pet-window', (_event, delta) => {
  if (!petWindow || petWindow.isDestroyed()) {
    return;
  }
  const x = Number(delta?.x) || 0;
  const y = Number(delta?.y) || 0;
  if (Math.abs(x) > 80 || Math.abs(y) > 80) {
    return;
  }
  const bounds = petWindow.getBounds();
  const display = screen.getDisplayMatching(bounds).workArea;
  const inset = 4;
  const nextX = clamp(bounds.x + x, display.x + inset, display.x + display.width - bounds.width - inset);
  const nextY = clamp(bounds.y + y, display.y + inset, display.y + display.height - bounds.height - inset);
  petWindow.setPosition(nextX, nextY, false);
});
