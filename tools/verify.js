'use strict';

/* Static release checks for the typing test. Run: node tools/verify.js */
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const html = read('index.html');
const js = read('script.js');
const css = read('style.css');

const results = [];
function check(name, ok, detail) {
    results.push({ name, ok: Boolean(ok), detail: detail || '' });
}

/* 1. JavaScript syntax */
try {
    execFileSync(process.execPath, ['--check', path.join(root, 'script.js')], { stdio: 'pipe' });
    check('script.js syntax', true);
} catch (error) {
    check('script.js syntax', false, String(error.stderr || error.message).trim().slice(0, 200));
}

/* 2. HTML and JS wiring */
const htmlIds = [...html.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
const duplicates = htmlIds.filter((id, index) => htmlIds.indexOf(id) !== index);
check('HTML IDs unique', duplicates.length === 0, duplicates.join(', '));

const jsIds = [...js.matchAll(/getElementById\('([^']+)'\)/g)].map(match => match[1]);
const missingIds = [...new Set(jsIds)].filter(id => !htmlIds.includes(id));
check('JS element IDs resolve', missingIds.length === 0, missingIds.join(', '));

const mapBlock = (js.split('const keyboardMap = {')[1] || '').split('};')[0];
const keyCodes = [...mapBlock.matchAll(/([A-Za-z0-9]+)\s*:/g)].map(match => match[1]);
const dataKeys = [...html.matchAll(/data-key="([^"]+)"/g)].map(match => match[1]);
const missingKeys = keyCodes.filter(code => !dataKeys.includes(code));
check('Keyboard codes have keys', keyCodes.length > 0 && missingKeys.length === 0, missingKeys.join(', '));

check('No console.log in production JS', !/console\.log\s*\(/.test(js));

/* 3. Release-specific guards */
check('Keypad sound function present', /function playKeySound\(/.test(js));
check('Sound throttle present', /lastSoundAt\s*<\s*18/.test(js));
check('Passage preference stored', /STORE_PASSAGE/.test(js));
check('Focus outline on passage card', /\.passage-card:focus-within\s*\{[^}]*outline:\s*2px/s.test(css));
check('Reduced-motion caret stays visible', /prefers-reduced-motion[\s\S]*span\.current::after[\s\S]*opacity:\s*1/.test(css));

/* 4. Color contrast (WCAG 2.2 AA normal text threshold: 4.5:1) */
const luminance = hex => {
    const channels = hex.replace('#', '').match(/../g)
        .map(value => parseInt(value, 16) / 255)
        .map(value => value <= 0.03928 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4));
    return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
};
const contrast = (a, b) => (Math.max(luminance(a), luminance(b)) + 0.05) /
    (Math.min(luminance(a), luminance(b)) + 0.05);

const darkBlock = css.split(":root[data-theme='dark']")[1] || '';
const token = (source, name) => (source.match(new RegExp('--' + name + ':\\s*(#[0-9A-Fa-f]{6})')) || [])[1];
const pairs = [
    ['light ink/surface', token(css, 'ink'), token(css, 'surface')],
    ['light muted/surface', token(css, 'muted'), token(css, 'surface')],
    ['light accent/surface', token(css, 'accent'), token(css, 'surface')],
    ['light button text/accent', token(css, 'accent-ink'), token(css, 'accent')],
    ['light correct text/bg', token(css, 'success-ink'), token(css, 'success-bg')],
    ['light error text/bg', token(css, 'error-ink'), token(css, 'error-bg')],
    ['light caret text/bg', token(css, 'accent'), token(css, 'accent-soft')],
    ['dark ink/surface', token(darkBlock, 'ink'), token(darkBlock, 'surface')],
    ['dark muted/surface', token(darkBlock, 'muted'), token(darkBlock, 'surface')],
    ['dark accent/surface', token(darkBlock, 'accent'), token(darkBlock, 'surface')],
    ['dark button text/accent', token(darkBlock, 'accent-ink'), token(darkBlock, 'accent')],
    ['dark correct text/bg', token(darkBlock, 'success-ink'), token(darkBlock, 'success-bg')],
    ['dark error text/bg', token(darkBlock, 'error-ink'), token(darkBlock, 'error-bg')]
];
for (const [name, foreground, background] of pairs) {
    if (!foreground || !background) {
        check('Contrast ' + name, false, 'color token not found');
        continue;
    }
    const ratio = contrast(foreground, background);
    check('Contrast ' + name, ratio >= 4.5, ratio.toFixed(2) + ':1');
}

/* Report */
let failures = 0;
for (const result of results) {
    if (!result.ok) failures++;
    console.log((result.ok ? 'PASS ' : 'FAIL ') + result.name + (result.detail ? ' — ' + result.detail : ''));
}
console.log('\n' + (results.length - failures) + '/' + results.length + ' checks passed');
process.exitCode = failures ? 1 : 0;
