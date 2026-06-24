const petButton = document.querySelector('#petButton');
const customPet = document.querySelector('#customPet');
const defaultPet = document.querySelector('#defaultPet');
const spritePet = document.querySelector('#spritePet');
const spritePetImage = document.querySelector('#spritePetImage');
const stage = document.querySelector('#petStage');
const wand = document.querySelector('#wand');
const bubble = document.querySelector('#bubble');
const alarmReminder = document.querySelector('#alarmReminder');
const alarmTitle = document.querySelector('#alarmTitle');
const alarmTime = document.querySelector('#alarmTime');
const alarmStopButton = document.querySelector('#alarmStopButton');

let mode = 'wand';
let rubs = 0;
let calmTimer;
let dragState = null;
let activePose = 'default';
let spriteEnabled = false;
let poseAssetMode = false;
let sheetReady = false;
let sheetSource = new Image();
let lastPointer = { dx: 0, dy: 0 };
let lastRubAt = 0;
let pettingState = null;
let pettingTimer = null;
let reminderTimer = null;
let alarmPoseTimer = null;
const DRAG_THRESHOLD = 10;
const REMINDER_DURATION = 60000;
const BUILTIN_POSE_BASE = '../assets/cat-poses/';

const SHEET = { width: 1306, height: 1204 };
const POSES = {
  default: [43, 18, 190, 228],
  lookLeft: [270, 18, 180, 228],
  lookRight: [490, 18, 185, 228],
  lookup: [690, 18, 185, 230],
  lowhead: [886, 26, 190, 220],
  walk: [1120, 24, 170, 230],
  tease: [35, 288, 245, 210],
  stand: [290, 288, 155, 220],
  belly: [495, 315, 365, 185],
  pounce: [880, 308, 200, 190],
  bored: [1120, 300, 155, 200],
  lick: [55, 545, 180, 180],
  sleep: [290, 545, 315, 180],
  loaf: [665, 535, 200, 185],
  peek: [910, 535, 165, 190],
  surprise: [1120, 535, 160, 190],
  petting: [45, 775, 240, 170],
  wandStand: [315, 770, 145, 190],
  box: [600, 760, 180, 190],
  lie: [810, 785, 315, 170],
  back: [1122, 760, 145, 200],
  eat: [45, 995, 185, 170],
  drink: [290, 985, 220, 180],
  butterfly: [610, 980, 175, 174],
  wash: [850, 980, 165, 176],
  stretch: [1075, 980, 210, 190]
};

function render(config) {
  mode = config.interactionMode || 'wand';
  document.documentElement.style.setProperty('--pet-size', `${config.petSize || 180}px`);
  stage.dataset.mode = mode;
  stage.dataset.emote = stage.dataset.emote || 'idle';

  if (config.petSpriteSheetUrl) {
    spriteEnabled = true;
    poseAssetMode = false;
    sheetReady = false;
    stage.dataset.builtinCat = 'false';
    spritePet.classList.add('visible');
    spritePet.classList.remove('pose-image');
    customPet.classList.remove('visible');
    defaultPet.classList.add('hidden');
    sheetSource = new Image();
    sheetSource.addEventListener('load', () => {
      sheetReady = true;
      setPose(activePose || 'default');
    }, { once: true });
    sheetSource.src = `${config.petSpriteSheetUrl}?v=${Date.now()}`;
    setPose(activePose || 'default');
  } else if (config.petImageUrl) {
    spriteEnabled = false;
    poseAssetMode = false;
    sheetReady = false;
    stage.dataset.builtinCat = 'false';
    customPet.src = `${config.petImageUrl}?v=${Date.now()}`;
    customPet.classList.add('visible');
    spritePet.classList.remove('visible');
    spritePet.classList.remove('pose-image');
    defaultPet.classList.add('hidden');
  } else {
    spriteEnabled = false;
    poseAssetMode = true;
    sheetReady = false;
    stage.dataset.builtinCat = 'true';
    spritePet.classList.add('visible', 'pose-image');
    customPet.removeAttribute('src');
    customPet.classList.remove('visible');
    defaultPet.classList.add('hidden');
    setPose(activePose || 'default');
  }
}

function setPose(pose) {
  if (poseAssetMode && POSES[pose]) {
    activePose = pose;
    spritePet.style.width = '';
    spritePet.style.height = '';
    spritePetImage.src = `${BUILTIN_POSE_BASE}${pose}.png`;
    return;
  }

  if (!spriteEnabled || !sheetReady || !POSES[pose]) {
    return;
  }

  activePose = pose;
  const [x, y, width, height] = POSES[pose];
  const scale = (Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pet-size')) || 180) / Math.max(width, height);
  const outWidth = Math.max(1, Math.round(width * scale));
  const outHeight = Math.max(1, Math.round(height * scale));
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });

  canvas.width = outWidth;
  canvas.height = outHeight;
  context.drawImage(sheetSource, x, y, width, height, 0, 0, outWidth, outHeight);
  removeGrayBackdrop(context, outWidth, outHeight);

  spritePet.style.width = `${outWidth}px`;
  spritePet.style.height = `${outHeight}px`;
  spritePetImage.style.width = '100%';
  spritePetImage.style.height = '100%';
  spritePetImage.style.left = '0';
  spritePetImage.style.top = '0';
  spritePetImage.src = canvas.toDataURL('image/png');
}

function removeGrayBackdrop(context, width, height) {
  const image = context.getImageData(0, 0, width, height);
  const data = image.data;
  const samples = [
    0,
    (width - 1) * 4,
    ((height - 1) * width) * 4,
    ((height - 1) * width + width - 1) * 4
  ];
  const bg = samples.reduce((sum, index) => {
    sum.r += data[index];
    sum.g += data[index + 1];
    sum.b += data[index + 2];
    return sum;
  }, { r: 0, g: 0, b: 0 });

  bg.r /= samples.length;
  bg.g /= samples.length;
  bg.b /= samples.length;

  for (let index = 0; index < data.length; index += 4) {
    const dr = data[index] - bg.r;
    const dg = data[index + 1] - bg.g;
    const db = data[index + 2] - bg.b;
    const distance = Math.sqrt(dr * dr + dg * dg + db * db);
    const brightness = (data[index] + data[index + 1] + data[index + 2]) / 3;

    if (distance < 48 || (distance < 72 && brightness < 120)) {
      data[index + 3] = 0;
    } else if (distance < 94 && brightness < 145) {
      data[index + 3] = Math.min(data[index + 3], Math.round((distance - 48) * 5));
    }
  }

  context.putImageData(image, 0, 0);
}

function chooseIdlePose(dx, dy) {
  if (dy < -0.2) {
    return 'lookup';
  }
  if (dy > 0.22) {
    return 'lowhead';
  }
  if (dx < -0.18) {
    return 'lookLeft';
  }
  if (dx > 0.18) {
    return 'lookRight';
  }
  return 'default';
}

function poseForEmote(kind) {
  if (kind === 'happy') {
    return mode === 'pet' ? 'petting' : 'belly';
  }
  if (kind === 'pounce') {
    return 'pounce';
  }
  if (kind === 'hunt') {
    return 'tease';
  }
  if (kind === 'shy') {
    return 'peek';
  }
  return chooseIdlePose(lastPointer.dx, lastPointer.dy);
}

function emote(kind, label) {
  stage.dataset.emote = kind;
  setPose(poseForEmote(kind));
  bubble.textContent = label;
  bubble.classList.remove('show');
  requestAnimationFrame(() => bubble.classList.add('show'));
  clearTimeout(calmTimer);
  calmTimer = setTimeout(() => {
    stage.dataset.emote = 'idle';
    setPose(chooseIdlePose(lastPointer.dx, lastPointer.dy));
    bubble.classList.remove('show');
  }, 1100);
}

function showBubble(label, duration = 900) {
  bubble.textContent = label;
  bubble.classList.remove('show');
  requestAnimationFrame(() => bubble.classList.add('show'));
  clearTimeout(calmTimer);
  calmTimer = setTimeout(() => bubble.classList.remove('show'), duration);
}

function hideReminder() {
  clearTimeout(reminderTimer);
  clearInterval(alarmPoseTimer);
  reminderTimer = null;
  alarmPoseTimer = null;
  stage.dataset.alarm = 'false';
  stage.dataset.emote = 'idle';
  setPose(chooseIdlePose(lastPointer.dx, lastPointer.dy));
  alarmReminder.classList.remove('show');
}

function showReminder(reminder) {
  stopPetting();
  clearTimeout(reminderTimer);
  clearInterval(alarmPoseTimer);
  bubble.classList.remove('show');
  stage.dataset.alarm = 'true';
  stage.dataset.emote = 'pounce';
  const alarmPoses = reminder?.source === 'pomodoro'
    ? ['stand', 'lookup', 'stretch', 'pounce']
    : ['surprise', 'pounce', 'lookup', 'stand'];
  let alarmPoseIndex = 0;
  setPose(alarmPoses[alarmPoseIndex]);
  alarmPoseTimer = setInterval(() => {
    alarmPoseIndex = (alarmPoseIndex + 1) % alarmPoses.length;
    setPose(alarmPoses[alarmPoseIndex]);
  }, 420);
  alarmTitle.textContent = reminder?.title || '\u8be5\u505a\u4e8b\u5566';
  alarmTime.textContent = reminder?.source === 'pomodoro'
    ? '\u756a\u8304\u95f9\u949f'
    : (reminder?.time ? `ALARM ${reminder.time}` : 'ALARM');
  alarmReminder.classList.remove('show');
  requestAnimationFrame(() => alarmReminder.classList.add('show'));
  clearTimeout(calmTimer);
  reminderTimer = setTimeout(hideReminder, REMINDER_DURATION);
}

function spawnHeart(x, y) {
  const heart = document.createElement('span');
  heart.className = 'heart';
  heart.textContent = '+';
  heart.style.left = `${x}px`;
  heart.style.top = `${y}px`;
  stage.appendChild(heart);
  setTimeout(() => heart.remove(), 820);
}

function pointForPetting() {
  const rect = stage.getBoundingClientRect();
  return {
    clientX: rect.left + rect.width / 2 + Math.sin(Date.now() / 180) * 32,
    clientY: rect.top + rect.height / 2 - rect.height * 0.18 + Math.cos(Date.now() / 220) * 18
  };
}

function pettingLevel(elapsed) {
  if (elapsed < 3000) {
    return { pose: 'petting', label: '\u6478\u5934', cadence: 360, emote: 'happy' };
  }
  if (elapsed < 7000) {
    return { pose: 'loaf', label: '\u597d\u8212\u670d', cadence: 260, emote: 'happy' };
  }
  return { pose: 'belly', label: '\u7ffb\u809a\u76ae', cadence: 190, emote: 'happy' };
}

function startPetting(event) {
  if (dragState?.dragging) {
    return;
  }
  pettingState = {
    startedAt: Date.now(),
    lastPulseAt: 0,
    pointerId: event.pointerId
  };
  stage.dataset.emote = 'happy';
  tickPetting();
}

function tickPetting() {
  if (!pettingState) {
    return;
  }

  const now = Date.now();
  const elapsed = now - pettingState.startedAt;
  const level = pettingLevel(elapsed);
  stage.dataset.emote = level.emote;
  setPose(level.pose);

  if (now - pettingState.lastPulseAt >= level.cadence) {
    const point = pointForPetting();
    rub(point, true, level.pose);
    showBubble(level.label, 650);
    pettingState.lastPulseAt = now;
  }

  pettingTimer = setTimeout(tickPetting, 80);
}

function stopPetting() {
  if (!pettingState) {
    return;
  }
  pettingState = null;
  clearTimeout(pettingTimer);
  stage.dataset.emote = 'idle';
  bubble.classList.remove('show');
  setPose(chooseIdlePose(lastPointer.dx, lastPointer.dy));
}

function bouncePetting(event) {
  const elapsed = Date.now() - pettingState.startedAt;
  const level = pettingLevel(elapsed);
  stage.classList.remove('hop', 'squish');
  requestAnimationFrame(() => stage.classList.add('squish'));
  setPose(level.pose);
  rub(event, true, level.pose);
  showBubble(['\u55b5~', '\u518d\u6478\u4e00\u4e0b', '\u597d\u75d2'][rubs % 3], 620);
}

function updatePointer(event) {
  if (stage.dataset.alarm === 'true') {
    return;
  }
  if (pettingState) {
    return;
  }

  const rect = stage.getBoundingClientRect();
  const x = event.clientX - rect.left;
  const y = event.clientY - rect.top;
  const dx = (x - rect.width / 2) / rect.width;
  const dy = (y - rect.height / 2) / rect.height;
  lastPointer = { dx, dy };

  stage.style.setProperty('--look-x', `${Math.max(-1, Math.min(1, dx)) * 10}px`);
  stage.style.setProperty('--look-y', `${Math.max(-1, Math.min(1, dy)) * 8}px`);
  stage.style.setProperty('--tilt', `${Math.max(-1, Math.min(1, dx)) * 6}deg`);

  if (mode === 'wand') {
    wand.style.left = `${x}px`;
    wand.style.top = `${y}px`;
    stage.dataset.emote = 'hunt';
    setPose('tease');
  }

  if (mode === 'shy') {
    stage.style.setProperty('--shy-x', `${dx > 0 ? -18 : 18}px`);
    stage.style.setProperty('--shy-y', `${dy > 0 ? -10 : 10}px`);
    stage.dataset.emote = 'shy';
    setPose('peek');
  }

  if (mode === 'pet') {
    if (!pettingState) {
      setPose(chooseIdlePose(dx, dy));
    }
  }

  if (mode !== 'pet' && mode !== 'wand' && mode !== 'shy') {
    setPose(chooseIdlePose(dx, dy));
  }
}

function rub(event, force = false, pose = 'petting') {
  if (!force && mode !== 'pet') {
    return;
  }

  const now = Date.now();
  if (now - lastRubAt < 90) {
    return;
  }
  lastRubAt = now;
  rubs += 1;
  const rect = stage.getBoundingClientRect();
  spawnHeart(event.clientX - rect.left, event.clientY - rect.top);

  if (rubs % 5 === 0) {
    if (!pettingState) {
      emote('happy', '\u559c\u6b22');
    }
  } else {
    stage.dataset.emote = 'happy';
    setPose(pose);
  }
}

stage.addEventListener('pointermove', updatePointer);
stage.addEventListener('pointermove', (event) => {
  if (dragState?.dragging) {
    stopPetting();
    return;
  }
});
stage.addEventListener('pointermove', dragWindow);
stage.addEventListener('contextmenu', (event) => event.preventDefault());

petButton.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  if (stage.dataset.alarm === 'true') {
    return;
  }
  if (event.button === 0 && pettingState) {
    bouncePetting(event);
    return;
  }

  if (event.button === 0) {
    dragState = {
      pointerId: event.pointerId,
      x: event.screenX,
      y: event.screenY,
      startX: event.screenX,
      startY: event.screenY,
      dragging: false,
      moved: false
    };
  }
  petButton.setPointerCapture(event.pointerId);
  stage.classList.remove('hop');
  requestAnimationFrame(() => stage.classList.add('hop'));

  if (event.button === 2) {
    emote('pounce', '\u6293!');
    return;
  }

  if (event.button === 0) {
    startPetting(event);
    return;
  }
});

function dragWindow(event) {
  if (!dragState || dragState.pointerId !== event.pointerId) {
    return;
  }

  const totalX = event.screenX - dragState.startX;
  const totalY = event.screenY - dragState.startY;
  if (!dragState.dragging && Math.hypot(totalX, totalY) < DRAG_THRESHOLD) {
    return;
  }

  dragState.dragging = true;
  const delta = {
    x: Math.round(event.screenX - dragState.x),
    y: Math.round(event.screenY - dragState.y)
  };

  if (delta.x === 0 && delta.y === 0) {
    return;
  }

  dragState.x = event.screenX;
  dragState.y = event.screenY;
  dragState.moved = true;
  window.desktopPet.movePetWindow(delta);
}

function endDrag(event) {
  if (dragState && dragState.pointerId === event.pointerId) {
    dragState = null;
  }
}

petButton.addEventListener('pointerup', endDrag);
petButton.addEventListener('pointercancel', endDrag);
alarmStopButton.addEventListener('click', hideReminder);

stage.addEventListener('pointerleave', () => {
  stopPetting();
  if (mode === 'wand') {
    stage.dataset.emote = 'idle';
    setPose('default');
  }
});

setInterval(() => {
  if ((!spriteEnabled && !poseAssetMode) || (stage.dataset.emote && stage.dataset.emote !== 'idle')) {
    return;
  }
  const idlePoses = ['default', 'loaf', 'sleep', 'lick', 'stretch', 'box'];
  setPose(idlePoses[Math.floor(Math.random() * idlePoses.length)]);
}, 6500);

window.desktopPet.getConfig().then(render);
window.desktopPet.onConfigUpdated(render);
window.desktopPet.onReminderFired(showReminder);
