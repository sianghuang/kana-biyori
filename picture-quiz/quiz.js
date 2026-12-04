'use strict';

const byId = id => document.getElementById(id);
const sheet = document.querySelector('.sheet');
const levels = byId('levels');
const picture = byId('picture');
const keyboard = byId('keyboard');
const keys = byId('keys');
const message = byId('message');
const layouts = {
  basic: ['あかさたなはまやらわ', 'いきしちにひみ　り　', 'うくすつぬふむゆる　', 'えけせてねへめ　れ　', 'おこそとのほもよろを', 'んー'],
  voiced: ['がざだばぱ', 'ぎじぢびぴ', 'ぐずづぶぷ', 'げぜでべぺ', 'ごぞどぼぽ', 'ゔ'],
  small: ['ゃゅょっぁぃぅぇぉゎ']
};

// Each row lists tap, left, up, right, down in that order.
const flickRows = ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの',
  'はひふへほ', 'まみむめも', 'や ゆ よ', 'らりるれろ', null, 'わをんー'];
const variants = ['あぁ', 'いぃ', 'うぅゔ', 'えぇ', 'おぉ', 'やゃ', 'ゆゅ', 'よょ', 'わゎ',
  'かが', 'きぎ', 'くぐ', 'けげ', 'こご', 'さざ', 'しじ', 'すず', 'せぜ', 'そぞ',
  'ただ', 'ちぢ', 'つっづ', 'てで', 'とど', 'はばぱ', 'ひびぴ', 'ふぶぷ', 'へべぺ', 'ほぼぽ'];
const flickKeys = byId('flick-keys');
// Flick keys commit on pointerup. Suppress the follow-up native tap gesture so
// a fast tap on the next control is not grouped with the preceding flick.
flickKeys.addEventListener('touchstart', event => event.preventDefault(), { passive: false });
let script = 'hiragana';

function asHiragana(text) {
  return text.replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

function keyLabel(text, targetScript = script) {
  return targetScript === 'hiragana' ? text : text.replace(/[ぁ-ゖ]/g, c => String.fromCharCode(c.charCodeAt(0) + 0x60));
}

let words = [];
let current = null;
let guess = '';
let round = 0;
let phase = 'loading';
let loadTimer;
const seen = new Set();
const unavailable = new Set();

function setPhase(value) {
  phase = value;
  sheet.dataset.state = value;
  const guessing = value === 'playing' || value === 'wrong';
  const finished = value === 'correct' || value === 'revealed';
  keyboard.hidden = !guessing;
  byId('listen').hidden = !guessing;
  byId('reveal').hidden = !guessing;
  byId('next').hidden = !finished;
  byId('answer').hidden = !finished;
  byId('retry').hidden = value !== 'error';
}

function drawKeys(group) {
  for (const button of byId('groups').children) {
    button.setAttribute('aria-pressed', String(button.dataset.group === group));
  }
  keys.dataset.group = group;
  keys.replaceChildren();
  for (const row of layouts[group]) {
    for (const kana of row) {
      if (kana === '　') {
        keys.append(document.createElement('span'));
        continue;
      }
      const button = document.createElement('button');
      button.textContent = keyLabel(kana);
      keys.append(button);
    }
  }
}

function drawKeyboard() {
  const flick = byId('layout').value === 'flick';
  for (const button of byId('scripts').children) {
    button.setAttribute('aria-pressed', String(button.dataset.script === script));
  }
  byId('keypad').dataset.layout = byId('layout').value;
  keys.hidden = flick;
  byId('groups').hidden = flick;
  byId('flick-hint').hidden = !flick;
  flickKeys.hidden = !flick;
  if (!flick) {
    drawKeys(keys.dataset.group || 'basic');
    return;
  }
  flickKeys.replaceChildren();
  for (const row of flickRows) {
    const button = document.createElement('button');
    if (row === null) {
      const label = document.createElement('b');
      label.textContent = '小・゛゜';
      button.append(label);
      button.setAttribute('aria-label', '切換上一字的小字、濁音或半濁音');
      bindFlick(button, label, ['小・゛゜'], changeLastKana);
    } else {
      const label = document.createElement('b');
      const hint = document.createElement('small');
      label.textContent = keyLabel(row[0]);
      hint.textContent = Array.from(row.slice(1), (c, i) =>
        c === ' ' ? '' : '←↑→↓'[i] + keyLabel(c)).filter(Boolean).join(' ');
      button.append(label, hint);
      bindFlick(button, label, row);
    }
    flickKeys.append(button);
  }
}

function bindFlick(button, label, row, activate = enterKana) {
  let start;
  function choice(event) {
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 12) return row[0];
    const index = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 3) : (dy < 0 ? 2 : 4);
    return (row[index] || '').trim();
  }
  button.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    start = { id: event.pointerId, x: event.clientX, y: event.clientY };
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener('pointermove', event => {
    if (start?.id === event.pointerId) label.textContent = keyLabel(choice(event)) || '·';
  });
  button.addEventListener('pointerup', event => {
    if (start?.id !== event.pointerId) return;
    const kana = choice(event);
    start = null;
    label.textContent = keyLabel(row[0]);
    if (kana) activate(keyLabel(kana));
  });
  button.addEventListener('lostpointercapture', () => {
    start = null;
    label.textContent = keyLabel(row[0]);
  });
  button.addEventListener('click', event => {
    if (event.detail === 0) activate(keyLabel(row[0]));
  });
}

function changeLastKana() {
  if (!guess || (phase !== 'playing' && phase !== 'wrong')) return;
  const last = guess.slice(-1);
  const base = asHiragana(last);
  const cycle = variants.find(group => group.includes(base));
  if (!cycle) return;
  const next = cycle[(cycle.indexOf(base) + 1) % cycle.length];
  guess = guess.slice(0, -1) + keyLabel(next, base === last ? 'hiragana' : 'katakana');
  updateGuess();
}

function drawSlots() {
  const slots = Array.from(current.reading, (_, index) => {
    const slot = document.createElement('span');
    slot.textContent = guess[index] || '';
    if (index === guess.length) slot.className = 'cursor';
    return slot;
  });
  byId('slots').replaceChildren(...slots);
  byId('erase').disabled = !guess.length;
  byId('submit').disabled = guess.length !== current.reading.length;
}

function prompt() {
  if (guess.length === current.reading.length) {
    message.textContent = '已輸入 ' + guess + '，按「送出」對答案。';
    return;
  }
  message.textContent = guess
    ? '已輸入 ' + guess + '（' + guess.length + '／' + current.reading.length + '）'
    : '用下方鍵盤填入 ' + current.reading.length + ' 個假名。';
}

function voicePreference() {
  try {
    return JSON.parse(localStorage.getItem('kanabiyori_state_v2'))?.voiceId;
  } catch {
    return undefined;
  }
}

function speakWord() {
  const status = byId('audio-status');
  status.textContent = '';
  window.KanaJapaneseSpeech.speak(current.reading, {
    preference: voicePreference(),
    onError: () => { status.textContent = '此裝置目前無法播放日語發音。'; }
  });
}

function finish(correct) {
  if (phase !== 'playing' && phase !== 'wrong') return;
  if (!correct) guess = /^[ァ-ヶー]+$/u.test(current.word) ? current.word : current.reading;
  drawSlots();
  setPhase(correct ? 'correct' : 'revealed');
  message.textContent = correct ? '答對了！' : '這題的答案';
  byId('word').textContent = current.word;
  byId('meaning').textContent = current.meaning;
  byId('next').focus();
  speakWord();
}

function enterKana(kana) {
  if (phase !== 'playing' && phase !== 'wrong') return;
  if (phase === 'wrong') guess = '';
  if (guess.length >= current.reading.length) return;
  guess += kana;
  updateGuess();
}

function updateGuess() {
  setPhase('playing');
  drawSlots();
  prompt();
}

function submitGuess() {
  if ((phase !== 'playing' && phase !== 'wrong') || guess.length !== current.reading.length) return;
  if (asHiragana(guess) === asHiragana(current.reading)) {
    finish(true);
  } else {
    setPhase('wrong');
    message.textContent = '再試一次。可刪除修改，也可以直接按假名重新拼寫。';
  }
}

function nextQuestion(failures = 0) {
  clearTimeout(loadTimer);
  window.KanaJapaneseSpeech.stop();
  const previous = current;
  current = null;
  guess = '';
  setPhase('loading');
  picture.replaceChildren();
  byId('slots').replaceChildren();
  byId('subject').textContent = '';
  byId('number').textContent = '看圖填字';
  byId('audio-status').textContent = '';
  const selected = new Set(Array.from(levels.querySelectorAll(':checked'), input => input.value));
  if (!selected.size) {
    message.textContent = '選擇至少一個級別即可出題。';
    return;
  }
  const pool = words.filter(word => selected.has(word.level) && !unavailable.has(word));
  if (!pool.length || failures >= 3) {
    setPhase('error');
    message.textContent = '題目圖片暫時無法載入，請重新載入。';
    return;
  }
  let remaining = pool.filter(word => !seen.has(word));
  if (!remaining.length) {
    pool.forEach(word => seen.delete(word));
    remaining = pool.length > 1 ? pool.filter(word => word !== previous) : pool;
  }
  const word = remaining[Math.floor(Math.random() * remaining.length)];
  current = word;
  message.textContent = '圖片載入中…';
  const image = new Image();
  image.hidden = true;
  image.alt = word.meaning;
  image.onload = () => {
    if (!picture.contains(image)) return;
    clearTimeout(loadTimer);
    seen.add(word);
    round += 1;
    byId('number').textContent = '第 ' + round + ' 題';
    byId('subject').textContent = word.level + ' · ' + word.category;
    image.hidden = false;
    setPhase('playing');
    drawSlots();
    script = /^[ァ-ヶー]+$/u.test(word.word) ? 'katakana' : 'hiragana';
    keys.dataset.group = 'basic';
    drawKeyboard();
    prompt();
  };
  function skipImage() {
    if (!picture.contains(image)) return;
    unavailable.add(word);
    nextQuestion(failures + 1);
  }
  image.onerror = skipImage;
  picture.append(image);
  loadTimer = setTimeout(skipImage, 7000);
  image.src = word.imageUrl;
}

async function loadBank() {
  levels.disabled = true;
  setPhase('loading');
  message.textContent = '題庫載入中…';
  try {
    const response = await fetch('./words.json');
    if (!response.ok) throw new Error('Vocabulary unavailable');
    words = (await response.json()).words;
    nextQuestion();
  } catch {
    setPhase('error');
    message.textContent = '題庫暫時無法載入，請重試。';
  } finally {
    levels.disabled = false;
  }
}

levels.addEventListener('change', () => {
  if (!words.length) return;
  const selected = levels.querySelectorAll(':checked');
  if (!Array.from(selected).some(input => input.value === current?.level)) nextQuestion();
});
byId('scripts').addEventListener('click', event => {
  if (!event.target.dataset.script) return;
  script = event.target.dataset.script;
  drawKeyboard();
});
byId('layout').addEventListener('change', drawKeyboard);
byId('groups').addEventListener('click', event => {
  if (event.target.dataset.group) drawKeys(event.target.dataset.group);
});
keys.addEventListener('click', event => {
  if (event.target.matches('button')) enterKana(event.target.textContent);
});
byId('erase').addEventListener('click', () => {
  guess = guess.slice(0, -1);
  updateGuess();
});
byId('submit').addEventListener('click', submitGuess);
byId('listen').addEventListener('click', speakWord);
byId('reveal').addEventListener('click', () => finish(false));
byId('next').addEventListener('click', () => nextQuestion());
byId('retry').addEventListener('click', () => {
  unavailable.clear();
  if (words.length) nextQuestion();
  else loadBank();
});
loadBank();
