const previewImage = document.querySelector('#previewImage');
const previewDefault = document.querySelector('#previewDefault');
const uploadButton = document.querySelector('#uploadButton');
const resetButton = document.querySelector('#resetButton');
const sizeInput = document.querySelector('#sizeInput');
const sizeLabel = document.querySelector('#sizeLabel');
const topInput = document.querySelector('#topInput');
const loginInput = document.querySelector('#loginInput');
const modeButtons = [...document.querySelectorAll('.mode-button')];
const reminderList = document.querySelector('#reminderList');
const addReminderButton = document.querySelector('#addReminderButton');
const focusMinutesInput = document.querySelector('#focusMinutesInput');
const breakMinutesInput = document.querySelector('#breakMinutesInput');
const pomodoroCountdown = document.querySelector('#pomodoroCountdown');
const startFocusButton = document.querySelector('#startFocusButton');
const startBreakButton = document.querySelector('#startBreakButton');
const stopPomodoroButton = document.querySelector('#stopPomodoroButton');

let activeConfig;
let activePomodoro = { running: false, mode: 'focus', remainingMs: 0 };

function render(config) {
  activeConfig = config;
  const size = config.petSize || 180;
  sizeInput.value = size;
  sizeLabel.textContent = size;
  topInput.checked = Boolean(config.alwaysOnTop);
  loginInput.checked = Boolean(config.launchAtLogin);
  focusMinutesInput.value = config.pomodoro?.focusMinutes || 25;
  breakMinutesInput.value = config.pomodoro?.breakMinutes || 5;
  renderReminders(config.reminders || []);
  renderPomodoro(activePomodoro);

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

function renderReminders(reminders) {
  reminderList.replaceChildren();

  if (!reminders.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-reminders';
    empty.textContent = '\u6682\u65e0\u63d0\u9192';
    reminderList.append(empty);
    return;
  }

  reminders.forEach((reminder) => {
    const row = document.createElement('article');
    row.className = 'reminder-row';
    row.dataset.id = reminder.id;

    const enabled = document.createElement('input');
    enabled.type = 'checkbox';
    enabled.className = 'reminder-enabled';
    enabled.checked = Boolean(reminder.enabled);
    enabled.setAttribute('aria-label', '\u542f\u7528\u63d0\u9192');

    const title = document.createElement('input');
    title.type = 'text';
    title.className = 'reminder-title';
    title.maxLength = 24;
    title.value = reminder.title || '';
    title.setAttribute('aria-label', '\u63d0\u9192\u540d\u79f0');

    const time = document.createElement('input');
    time.type = 'time';
    time.className = 'reminder-time';
    time.value = reminder.time || '09:00';
    time.setAttribute('aria-label', '\u63d0\u9192\u65f6\u95f4');

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'reminder-delete';
    remove.textContent = 'x';
    remove.title = '\u5220\u9664';
    remove.setAttribute('aria-label', '\u5220\u9664\u63d0\u9192');

    row.append(enabled, title, time, remove);
    reminderList.append(row);
  });
}

function currentReminders() {
  return (activeConfig?.reminders || []).map((reminder) => ({ ...reminder }));
}

function nextReminderId() {
  return `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

async function saveReminders(reminders) {
  render(await window.desktopPet.updateConfig({ reminders }));
}

function formatDuration(ms) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function renderPomodoro(state) {
  activePomodoro = state || activePomodoro;
  const fallbackMinutes = activePomodoro.mode === 'break'
    ? Number(breakMinutesInput.value || 5)
    : Number(focusMinutesInput.value || 25);
  pomodoroCountdown.textContent = activePomodoro.running
    ? formatDuration(activePomodoro.remainingMs)
    : `${String(fallbackMinutes).padStart(2, '0')}:00`;
  pomodoroCountdown.dataset.mode = activePomodoro.mode || 'focus';
  startFocusButton.classList.toggle('active-timer', activePomodoro.running && activePomodoro.mode === 'focus');
  startBreakButton.classList.toggle('active-timer', activePomodoro.running && activePomodoro.mode === 'break');
  stopPomodoroButton.disabled = !activePomodoro.running;
}

async function savePomodoroDurations() {
  render(await window.desktopPet.updateConfig({
    pomodoro: {
      focusMinutes: Number(focusMinutesInput.value),
      breakMinutes: Number(breakMinutesInput.value)
    }
  }));
  renderPomodoro(await window.desktopPet.getPomodoro());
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

focusMinutesInput.addEventListener('change', savePomodoroDurations);
breakMinutesInput.addEventListener('change', savePomodoroDurations);

startFocusButton.addEventListener('click', async () => {
  await savePomodoroDurations();
  renderPomodoro(await window.desktopPet.startPomodoro('focus'));
});

startBreakButton.addEventListener('click', async () => {
  await savePomodoroDurations();
  renderPomodoro(await window.desktopPet.startPomodoro('break'));
});

stopPomodoroButton.addEventListener('click', async () => {
  renderPomodoro(await window.desktopPet.stopPomodoro());
});

addReminderButton.addEventListener('click', async () => {
  await saveReminders([
    ...currentReminders(),
    {
      id: nextReminderId(),
      title: '\u65b0\u63d0\u9192',
      time: '09:00',
      enabled: true
    }
  ]);
});

reminderList.addEventListener('click', async (event) => {
  const row = event.target.closest('.reminder-row');
  if (!row || !event.target.classList.contains('reminder-delete')) {
    return;
  }

  await saveReminders(currentReminders().filter((reminder) => reminder.id !== row.dataset.id));
});

reminderList.addEventListener('change', async (event) => {
  const row = event.target.closest('.reminder-row');
  if (!row) {
    return;
  }

  const next = currentReminders().map((reminder) => {
    if (reminder.id !== row.dataset.id) {
      return reminder;
    }

    return {
      ...reminder,
      enabled: row.querySelector('.reminder-enabled').checked,
      title: row.querySelector('.reminder-title').value,
      time: row.querySelector('.reminder-time').value
    };
  });

  await saveReminders(next);
});

window.desktopPet.getConfig().then(render);
window.desktopPet.getPomodoro().then(renderPomodoro);
window.desktopPet.onPomodoroUpdated(renderPomodoro);
window.desktopPet.onConfigUpdated((config) => {
  if (JSON.stringify(config) !== JSON.stringify(activeConfig)) {
    render(config);
  }
});
