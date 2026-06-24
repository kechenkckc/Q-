const { app, BrowserWindow, ipcMain, dialog, Menu, Tray, nativeImage, screen, Notification } = require('electron');
const path = require('node:path');
const fs = require('node:fs');

const userData = app.getPath('userData');
const configPath = path.join(userData, 'config.json');

let petWindow;
let settingsWindow;
let tray;
let reminderTimer;
let pomodoroTimer;
const firedReminders = new Set();

const defaultReminders = [
  { id: 'clock-in', title: '\u4e0a\u73ed\u6253\u5361', time: '09:00', enabled: true },
  { id: 'clock-out', title: '\u4e0b\u73ed\u6253\u5361', time: '18:00', enabled: true },
  { id: 'lunch-order', title: '\u8be5\u70b9\u5916\u5356\u4e86', time: '11:20', enabled: true },
  { id: 'bathroom', title: '\u8bb0\u5f97\u4e0a\u5395\u6240', time: '15:30', enabled: true }
];

let config = {
  petImage: '',
  petSpriteSheet: '',
  petSize: 180,
  interactionMode: 'pet',
  alwaysOnTop: true,
  launchAtLogin: false,
  reminders: defaultReminders.map((reminder) => ({ ...reminder })),
  pomodoro: {
    focusMinutes: 25,
    breakMinutes: 5
  }
};

let pomodoroState = {
  running: false,
  mode: 'focus',
  endsAt: 0
};

const text = {
  app: '\u7535\u5b50\u684c\u5ba0',
  settings: '\u7535\u5b50\u684c\u5ba0\u8bbe\u7f6e',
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
      const loaded = JSON.parse(fs.readFileSync(configPath, 'utf8'));
      config = { ...config, ...loaded };
      config.petSpriteSheet = '';
      config.petImage = '';
      config.interactionMode = 'pet';
      config.reminders = normalizeReminders(config.reminders, true);
      config.pomodoro = normalizePomodoro(config.pomodoro);
      saveConfig();
    }
  } catch {
    saveConfig();
  }
}

function saveConfig() {
  fs.mkdirSync(userData, { recursive: true });
  config.reminders = normalizeReminders(config.reminders);
  config.pomodoro = normalizePomodoro(config.pomodoro);
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
}

function normalizeReminders(reminders, useDefaults = false) {
  if (!Array.isArray(reminders)) {
    return useDefaults ? defaultReminders.map((reminder) => ({ ...reminder })) : [];
  }
  if (reminders.length === 0) {
    return [];
  }

  const usedIds = new Set();
  return reminders
    .map((reminder, index) => {
      const title = String(reminder?.title || '').trim().slice(0, 24);
      const time = String(reminder?.time || '').trim();
      const normalizedTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? time : '09:00';
      const rawId = String(reminder?.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
      let id = rawId || `reminder-${Date.now()}-${index}`;
      while (usedIds.has(id)) {
        id = `${id}-${index}`;
      }
      usedIds.add(id);

      return {
        id,
        title: title || '\u65b0\u63d0\u9192',
        time: normalizedTime,
        enabled: Boolean(reminder?.enabled)
      };
    })
    .slice(0, 24);
}

function normalizePomodoro(pomodoro) {
  return {
    focusMinutes: clampMinutes(pomodoro?.focusMinutes, 25),
    breakMinutes: clampMinutes(pomodoro?.breakMinutes, 5)
  };
}

function clampMinutes(value, fallback) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.min(180, Math.max(1, Math.round(number)));
}

function makeIcon() {
  const iconPath = path.join(
    __dirname,
    '..',
    'assets',
    process.platform === 'darwin' ? 'trayTemplate.png' : 'tray.ico'
  );
  const image = nativeImage.createFromPath(iconPath);
  if (!image.isEmpty()) {
    if (process.platform === 'darwin') {
      image.setTemplateImage(true);
      return image;
    }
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
    width: Math.max(380, size + 210),
    height: size + 300
  };
}

function createPetWindow() {
  const display = screen.getPrimaryDisplay().workArea;
  const size = Number(config.petSize) || 180;
  const windowSize = petWindowSize(size);

  petWindow = new BrowserWindow({
    width: windowSize.width,
    height: windowSize.height,
    x: display.x + display.width - windowSize.width - 24,
    y: display.y + display.height - windowSize.height - 24,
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
    height: 780,
    minWidth: 460,
    minHeight: 680,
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

function todayKey(date = new Date()) {
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
}

function checkReminders() {
  const now = new Date();
  const currentTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const today = todayKey(now);

  for (const reminder of normalizeReminders(config.reminders)) {
    if (!reminder.enabled || reminder.time !== currentTime) {
      continue;
    }

    const fireKey = `${today}:${reminder.id}:${reminder.time}`;
    if (firedReminders.has(fireKey)) {
      continue;
    }

    firedReminders.add(fireKey);
    fireReminder(reminder);
  }

  if (firedReminders.size > 200) {
    for (const key of [...firedReminders]) {
      if (!key.startsWith(`${today}:`)) {
        firedReminders.delete(key);
      }
    }
  }
}

function fireReminder(reminder) {
  const payload = {
    id: reminder.id,
    title: reminder.title,
    time: reminder.time,
    source: reminder.source || 'reminder'
  };

  petWindow?.webContents.send('reminder-fired', payload);

  if (Notification.isSupported()) {
    new Notification({
      title: text.app,
      body: reminder.title,
      silent: false
    }).show();
  }
}

function startReminderTimer() {
  clearInterval(reminderTimer);
  checkReminders();
  reminderTimer = setInterval(checkReminders, 15000);
}

function publicPomodoroState() {
  return {
    ...pomodoroState,
    remainingMs: pomodoroState.running ? Math.max(0, pomodoroState.endsAt - Date.now()) : 0
  };
}

function broadcastPomodoro() {
  const next = publicPomodoroState();
  settingsWindow?.webContents.send('pomodoro-updated', next);
}

function startPomodoro(mode = pomodoroState.mode) {
  const nextMode = mode === 'break' ? 'break' : 'focus';
  const minutes = nextMode === 'break' ? config.pomodoro.breakMinutes : config.pomodoro.focusMinutes;
  pomodoroState = {
    running: true,
    mode: nextMode,
    endsAt: Date.now() + minutes * 60 * 1000
  };
  broadcastPomodoro();
  return publicPomodoroState();
}

function stopPomodoro() {
  pomodoroState = {
    ...pomodoroState,
    running: false,
    endsAt: 0
  };
  broadcastPomodoro();
  return publicPomodoroState();
}

function completePomodoro() {
  const completedMode = pomodoroState.mode;
  pomodoroState = {
    running: false,
    mode: completedMode === 'focus' ? 'break' : 'focus',
    endsAt: 0
  };
  const title = completedMode === 'focus'
    ? '\u756a\u8304\u65f6\u95f4\u5230\uff0c\u4f11\u606f\u4e00\u4e0b'
    : '\u4f11\u606f\u7ed3\u675f\uff0c\u5f00\u59cb\u4e13\u6ce8';
  fireReminder({
    id: `pomodoro-${completedMode}-${Date.now()}`,
    title,
    time: '',
    source: 'pomodoro'
  });
  broadcastPomodoro();
}

function checkPomodoro() {
  if (!pomodoroState.running) {
    return;
  }
  if (Date.now() >= pomodoroState.endsAt) {
    completePomodoro();
    return;
  }
  broadcastPomodoro();
}

function startPomodoroTimer() {
  clearInterval(pomodoroTimer);
  pomodoroTimer = setInterval(checkPomodoro, 1000);
}

app.whenReady().then(() => {
  loadConfig();
  app.setLoginItemSettings({ openAtLogin: config.launchAtLogin });
  createPetWindow();
  createSettingsWindow();
  createTray();
  startReminderTimer();
  startPomodoroTimer();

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
  if (Array.isArray(patch.reminders)) {
    allowed.reminders = normalizeReminders(patch.reminders);
  }
  if (typeof patch.pomodoro === 'object' && patch.pomodoro) {
    allowed.pomodoro = normalizePomodoro({ ...config.pomodoro, ...patch.pomodoro });
  }
  if (['wand', 'pet', 'shy'].includes(patch.interactionMode)) {
    allowed.interactionMode = patch.interactionMode;
  }

  config = { ...config, ...allowed };
  saveConfig();

  if (typeof allowed.petSize === 'number') {
    const windowSize = petWindowSize(allowed.petSize);
    petWindow?.setSize(windowSize.width, windowSize.height);
  }
  if (typeof allowed.alwaysOnTop === 'boolean') {
    petWindow?.setAlwaysOnTop(allowed.alwaysOnTop, 'screen-saver');
  }

  if (allowed.interactionMode) {
    createTray();
  }

  if (allowed.reminders) {
    checkReminders();
  }

  broadcastConfig();
  broadcastPomodoro();
  return publicConfig();
});

ipcMain.handle('get-pomodoro', () => publicPomodoroState());

ipcMain.handle('start-pomodoro', (_event, mode) => startPomodoro(mode));

ipcMain.handle('stop-pomodoro', () => stopPomodoro());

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
  petWindow.setPosition(bounds.x + x, bounds.y + y, false);
});
