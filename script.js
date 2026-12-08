'use strict';

/* Elements — IDs are kept stable from the original implementation. */
const passageDisplay = document.getElementById('passage-display');
const typingInput = document.getElementById('typing-input');
const passageSelect = document.getElementById('passage-select');
const restartBtn = document.getElementById('restart-btn');
const newPassageBtn = document.getElementById('new-passage-btn');
const virtualKeyboard = document.getElementById('virtual-keyboard');
const keyboardSection = document.getElementById('keyboard-section');
const keyboardToggle = document.getElementById('keyboard-toggle');
const themeToggle = document.getElementById('theme-toggle');
const soundToggle = document.getElementById('sound-toggle');
const progressFill = document.getElementById('progress-fill');
const progressLabel = document.getElementById('progress-label');
const bestDisplay = document.getElementById('best-display');
const srStatus = document.getElementById('sr-status');
const completionModal = document.getElementById('completion-modal');
const modalBestNote = document.getElementById('modal-best-note');

const wpmDisplay = document.getElementById('wpm-display');
const accuracyDisplay = document.getElementById('accuracy-display');
const timeDisplay = document.getElementById('time-display');
const modalWPM = document.getElementById('modal-wpm');
const modalAccuracy = document.getElementById('modal-accuracy');
const modalTime = document.getElementById('modal-time');
const modalCorrectChars = document.getElementById('modal-correct-chars');
const modalIncorrectChars = document.getElementById('modal-incorrect-chars');
const modalTotalTyped = document.getElementById('modal-total-typed');
const modalContinueSameBtn = document.getElementById('modal-continue-same-btn');
const modalStartNextBtn = document.getElementById('modal-start-next-btn');

const keyboardMap = {
    Backquote: '`', Digit1: '1', Digit2: '2', Digit3: '3', Digit4: '4', Digit5: '5',
    Digit6: '6', Digit7: '7', Digit8: '8', Digit9: '9', Digit0: '0', Minus: '-',
    Equal: '=', Backspace: 'Backspace', Tab: 'Tab', KeyQ: 'Q', KeyW: 'W', KeyE: 'E',
    KeyR: 'R', KeyT: 'T', KeyY: 'Y', KeyU: 'U', KeyI: 'I', KeyO: 'O', KeyP: 'P',
    BracketLeft: '[', BracketRight: ']', Backslash: '\\', CapsLock: 'CapsLock',
    KeyA: 'A', KeyS: 'S', KeyD: 'D', KeyF: 'F', KeyG: 'G', KeyH: 'H', KeyJ: 'J',
    KeyK: 'K', KeyL: 'L', Semicolon: ';', Quote: "'", Enter: 'Enter',
    ShiftLeft: 'ShiftLeft', KeyZ: 'Z', KeyX: 'X', KeyC: 'C', KeyV: 'V', KeyB: 'B',
    KeyN: 'N', KeyM: 'M', Comma: ',', Period: '.', Slash: '/', ShiftRight: 'ShiftRight',
    Space: 'Space'
};

const virtualKeys = {};
for (const code in keyboardMap) {
    const keyElement = virtualKeyboard.querySelector('[data-key="' + code + '"]');
    if (keyElement) virtualKeys[code] = keyElement;
}

const passages = [
    "The quick brown fox jumps over the lazy dog.",
    "Sphinx of black quartz, judge my vow.",
    "How vexingly quick daft zebras jump!",
    "The five boxing wizards jump quickly.",
    "Bright vixens jump; dozy fowl quack.",
    "He promptly judged the two fake ivory statues.",
    "A wizard's job is to vex chumps quickly in fog.",
    "Few black taxis drive up major roads on quiet hazy nights.",
    "The job of waxing linoleum frequently peeves chintzy kids.",
    "All questions asked by five watched experts amaze the judge."
];

const STORE_BEST = 'speed-typing-test.best';
const STORE_THEME = 'speed-typing-test.theme';
const STORE_SOUND = 'speed-typing-test.sound';
const STORE_PASSAGE = 'speed-typing-test.passage';

let currentPassage = '';
let characterIndex = 0;
let correctCharacters = 0;
let incorrectCharacters = 0;
let totalCharactersTyped = 0;
let startTime;
let endTime;
let timerInterval;
let soundEnabled = true;
let audioContext = null;
let noiseBuffer = null;
let lastSoundAt = 0;
let personalBest = null;

function readStored(key) {
    try {
        return localStorage.getItem(key);
    } catch (error) {
        return null;
    }
}

function writeStored(key, value) {
    try {
        localStorage.setItem(key, value);
    } catch (error) {
        /* Private browsing or disabled storage — the test still works. */
    }
}

/* Core engine — formulas are unchanged from the original implementation. */

function loadPassage(passage) {
    currentPassage = passage;
    passageDisplay.replaceChildren();
    const fragment = document.createDocumentFragment();
    for (const char of passage) {
        const span = document.createElement('span');
        span.textContent = char;
        fragment.appendChild(span);
    }
    passageDisplay.appendChild(fragment);

    characterIndex = 0;
    correctCharacters = 0;
    incorrectCharacters = 0;
    totalCharactersTyped = 0;
    startTime = null;
    endTime = null;
    clearInterval(timerInterval);

    updateCurrentCharacterHighlight();
    updateProgress();
    updateMetricsDisplay(0, 0, 0);
    clearActiveKeys();

    typingInput.value = '';
    typingInput.disabled = false;
    typingInput.focus();
    completionModal.classList.add('hidden');
    srStatus.textContent = 'New passage loaded. Start typing to begin.';
}

function updateCurrentCharacterHighlight() {
    const characters = passageDisplay.querySelectorAll('span');
    characters.forEach(function (span) { span.classList.remove('current'); });
    if (characterIndex < characters.length) {
        characters[characterIndex].classList.add('current');
    }
}

function calculateWPM(timeInSeconds) {
    if (timeInSeconds === 0) return 0;
    const wordsTyped = totalCharactersTyped / 5;
    return Math.round((wordsTyped / timeInSeconds) * 60);
}

function calculateNetWPM(timeInSeconds) {
    if (timeInSeconds === 0) return 0;
    const grossWPM = calculateWPM(timeInSeconds);
    const errorsPerMinute = incorrectCharacters / (timeInSeconds / 60);
    return Math.round(grossWPM - errorsPerMinute);
}

function calculateAccuracy() {
    const totalTyped = correctCharacters + incorrectCharacters;
    if (totalTyped === 0) return 0;
    return Math.round((correctCharacters / totalTyped) * 100);
}

function formatTime(timeInSeconds) {
    const minutes = Math.floor(timeInSeconds / 60);
    const seconds = Math.floor(timeInSeconds % 60);
    return String(minutes).padStart(2, '0') + ':' + String(seconds).padStart(2, '0');
}

function updateMetricsDisplay(wpm, accuracy, time) {
    wpmDisplay.textContent = wpm;
    accuracyDisplay.textContent = accuracy + '%';
    timeDisplay.textContent = formatTime(time);
    modalWPM.textContent = wpm;
    modalAccuracy.textContent = accuracy + '%';
    modalTime.textContent = formatTime(time);
    modalCorrectChars.textContent = correctCharacters;
    modalIncorrectChars.textContent = incorrectCharacters;
    modalTotalTyped.textContent = totalCharactersTyped;
}

function updateProgress() {
    const total = currentPassage.length;
    const done = Math.min(characterIndex, total);
    progressFill.style.width = (total ? (done / total) * 100 : 0) + '%';
    progressLabel.textContent = done + ' / ' + total;
}

/* Small product additions */

function renderBest() {
    bestDisplay.textContent = personalBest ? personalBest.wpm + ' WPM' : '—';
    bestDisplay.title = personalBest ? personalBest.accuracy + '% accuracy' : 'No result yet';
}

function loadBest() {
    try {
        const stored = JSON.parse(readStored(STORE_BEST) || 'null');
        if (stored && Number.isFinite(stored.wpm) && Number.isFinite(stored.accuracy)) {
            personalBest = { wpm: stored.wpm, accuracy: stored.accuracy };
        }
    } catch (error) {
        personalBest = null;
    }
    renderBest();
}

function recordBest(netWpm, accuracy) {
    const isNew = !personalBest || netWpm > personalBest.wpm ||
        (netWpm === personalBest.wpm && accuracy > personalBest.accuracy);
    if (isNew) {
        personalBest = { wpm: netWpm, accuracy: accuracy };
        writeStored(STORE_BEST, JSON.stringify(personalBest));
        renderBest();
    }
    return isNew;
}

/* Keypad press effect: a short filtered noise click plus a low tonal body.
   One noise buffer is reused and a small throttle keeps fast typing smooth. */
function ensureAudio() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;
    if (!audioContext) audioContext = new AudioContextClass();
    if (audioContext.state === 'suspended') audioContext.resume();
    if (!noiseBuffer) {
        const length = Math.floor(audioContext.sampleRate * 0.04);
        noiseBuffer = audioContext.createBuffer(1, length, audioContext.sampleRate);
        const channel = noiseBuffer.getChannelData(0);
        for (let i = 0; i < length; i++) channel[i] = Math.random() * 2 - 1;
    }
    return true;
}

function playKeySound(kind) {
    if (!soundEnabled) return;
    const now = performance.now();
    if (now - lastSoundAt < 18) return;
    lastSoundAt = now;

    try {
        if (!ensureAudio()) return;
        const time = audioContext.currentTime;
        const isError = kind === 'error';
        const isHeavy = kind === 'heavy';

        const click = audioContext.createBufferSource();
        const band = audioContext.createBiquadFilter();
        const clickGain = audioContext.createGain();
        click.buffer = noiseBuffer;
        band.type = 'bandpass';
        band.frequency.value = isError ? 1100 : (isHeavy ? 1600 : 2400);
        band.Q.value = 0.9;
        clickGain.gain.setValueAtTime(isError ? 0.05 : 0.035, time);
        clickGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.032);
        click.connect(band).connect(clickGain).connect(audioContext.destination);
        click.start(time);
        click.stop(time + 0.04);

        const body = audioContext.createOscillator();
        const bodyGain = audioContext.createGain();
        body.type = 'triangle';
        body.frequency.setValueAtTime(isError ? 150 : (isHeavy ? 190 : 230), time);
        body.frequency.exponentialRampToValueAtTime(isError ? 90 : 120, time + 0.045);
        bodyGain.gain.setValueAtTime(0.04, time);
        bodyGain.gain.exponentialRampToValueAtTime(0.0001, time + 0.05);
        body.connect(bodyGain).connect(audioContext.destination);
        body.start(time);
        body.stop(time + 0.055);
    } catch (error) {
        /* Sound is optional and must never interrupt typing. */
    }
}

function soundKindFor(event) {
    if (event.code === 'Backspace' || event.code === 'Delete' ||
        event.code === 'Space' || event.code === 'Enter' || event.code === 'Tab') return 'heavy';
    if (event.key.length !== 1) return 'heavy';
    return event.key === currentPassage[characterIndex] ? 'click' : 'error';
}

function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    themeToggle.setAttribute('aria-label', theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme');
    writeStored(STORE_THEME, theme);
    window.dispatchEvent(new CustomEvent('themechange', { detail: theme }));
}

function setSound(on) {
    soundEnabled = on;
    const label = on ? 'Key sounds on' : 'Key sounds off';
    soundToggle.setAttribute('aria-pressed', String(on));
    soundToggle.setAttribute('aria-label', label);
    soundToggle.title = label;
    soundToggle.classList.toggle('is-on', on);
    writeStored(STORE_SOUND, on ? 'on' : 'off');
}

function clearActiveKeys() {
    for (const code in virtualKeys) virtualKeys[code].classList.remove('active');
}

function announceCompletion(wpm, accuracy, time) {
    srStatus.textContent = 'Test complete. Net ' + wpm + ' words per minute. Accuracy ' +
        accuracy + ' percent. Time ' + formatTime(time) + '.';
}

/* Wiring */

passages.forEach(function (passage, index) {
    const option = document.createElement('option');
    option.value = String(index);
    option.textContent = passage.length > 30 ? passage.substring(0, 30) + '…' : passage;
    passageSelect.appendChild(option);
});

passageSelect.addEventListener('change', function (event) {
    writeStored(STORE_PASSAGE, event.target.value);
    loadPassage(passages[event.target.value]);
});

restartBtn.addEventListener('click', function () {
    loadPassage(currentPassage);
});

newPassageBtn.addEventListener('click', function () {
    let index = Math.floor(Math.random() * passages.length);
    if (passages.length > 1 && passages[index] === currentPassage) {
        index = (index + 1) % passages.length;
    }
    passageSelect.value = String(index);
    writeStored(STORE_PASSAGE, String(index));
    loadPassage(passages[index]);
});

passageDisplay.addEventListener('click', function () {
    typingInput.focus();
});

// A typing test measures typing, not pasting. Block paste so the metrics stay meaningful.
typingInput.addEventListener('paste', function (event) {
    event.preventDefault();
});

typingInput.addEventListener('input', function (event) {
    if (!startTime) {
        startTime = new Date().getTime();
        timerInterval = setInterval(function () {
            const elapsed = (new Date().getTime() - startTime) / 1000;
            updateMetricsDisplay(calculateWPM(elapsed), calculateAccuracy(), elapsed);
        }, 1000);
    }

    const typedText = event.target.value;
    const characters = passageDisplay.querySelectorAll('span');
    characters.forEach(function (span) { span.classList.remove('correct', 'incorrect'); });

    for (let i = 0; i < typedText.length; i++) {
        characters[i].classList.add(typedText[i] === currentPassage[i] ? 'correct' : 'incorrect');
    }

    characterIndex = typedText.length;
    correctCharacters = 0;
    incorrectCharacters = 0;
    totalCharactersTyped = typedText.length;
    for (let i = 0; i < typedText.length; i++) {
        if (typedText[i] === currentPassage[i]) correctCharacters++;
        else incorrectCharacters++;
    }

    updateCurrentCharacterHighlight();
    updateProgress();

    if (characterIndex >= currentPassage.length) {
        endTime = new Date().getTime();
        const elapsed = (endTime - startTime) / 1000;
        const finalWPM = calculateWPM(elapsed);
        const finalNetWPM = calculateNetWPM(elapsed);
        const finalAccuracy = calculateAccuracy();
        updateMetricsDisplay(finalNetWPM, finalAccuracy, elapsed);
        const isBest = recordBest(finalNetWPM, finalAccuracy);
        announceCompletion(finalNetWPM, finalAccuracy, elapsed);
        modalBestNote.classList.toggle('hidden', !isBest);
        typingInput.disabled = true;
        clearInterval(timerInterval);
        completionModal.classList.remove('hidden');
        modalStartNextBtn.focus();
    }
});

typingInput.addEventListener('keydown', function (event) {
    const virtualKey = virtualKeys[event.code];
    if (virtualKey) virtualKey.classList.add('active');
    if (!event.repeat) playKeySound(soundKindFor(event));
    if (event.key.length === 1 && characterIndex < currentPassage.length &&
        event.key === currentPassage[characterIndex] && window.typingAmbience) {
        window.typingAmbience.pulse();
    }
});

typingInput.addEventListener('keyup', function (event) {
    const virtualKey = virtualKeys[event.code];
    if (virtualKey) virtualKey.classList.remove('active');
});

modalContinueSameBtn.addEventListener('click', function () {
    completionModal.classList.add('hidden');
    loadPassage(currentPassage);
});

modalStartNextBtn.addEventListener('click', function () {
    completionModal.classList.add('hidden');
    newPassageBtn.click();
});

keyboardToggle.addEventListener('click', function () {
    const collapsed = keyboardSection.classList.toggle('is-collapsed');
    keyboardToggle.setAttribute('aria-expanded', String(!collapsed));
    keyboardToggle.textContent = collapsed ? 'Show' : 'Hide';
});

themeToggle.addEventListener('click', function () {
    applyTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
});

soundToggle.addEventListener('click', function () {
    setSound(!soundEnabled);
});

/* Initial state */

loadBest();
const storedSound = readStored(STORE_SOUND);
setSound(storedSound === null ? true : storedSound === 'on');
const storedTheme = readStored(STORE_THEME);
const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
applyTheme(storedTheme === 'dark' || storedTheme === 'light' ? storedTheme : (prefersDark ? 'dark' : 'light'));
const storedPassage = Number(readStored(STORE_PASSAGE));
const initialIndex = Number.isInteger(storedPassage) && storedPassage >= 0 && storedPassage < passages.length
    ? storedPassage : 0;
passageSelect.value = String(initialIndex);
loadPassage(passages[initialIndex]);
