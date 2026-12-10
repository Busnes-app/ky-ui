import { applyTheme, readChoice, saveChoice, watchChoice } from '/theme.js';
import { SYSTEM_THEME, THEME_CATALOG, THEME_PAIRS, applyThemeVariables, findTheme } from '/themes.js';
import { appHref, appMark } from '/appmarks.js';
import { initMenuButtons } from '/menu.js';
import { storagePercent, storageText } from '/account.js';

const select = document.querySelector('#theme');
const grid = document.querySelector('.ky-appearance-grid');
for (const theme of [SYSTEM_THEME, ...THEME_CATALOG, ...THEME_PAIRS]) {
  if (![...select.options].some(option => option.value === theme.id)) select.add(new Option(theme.name, theme.id));
  const card = document.createElement('label');
  card.className = 'ky-appearance-option';
  const radio = document.createElement('input');
  Object.assign(radio, { type: 'radio', name: 'appearance', value: theme.id, className: 'ky-appearance-radio' });
  const preview = document.createElement('span');
  preview.className = 'ky-appearance-preview';
  preview.dataset.kyPreview = theme.id;
  preview.setAttribute('aria-hidden', 'true');
  const name = document.createElement('span');
  name.className = 'ky-appearance-name';
  name.textContent = theme.name;
  const mode = document.createElement('small');
  mode.className = 'ky-appearance-mode';
  mode.textContent = { system: 'Light or dark', light: 'Light', dark: 'Dark' }[theme.scheme] ?? 'Follows device';
  card.append(radio, preview, name, mode);
  grid.append(card);
}
function render() {
  const choice = readChoice('fixture-theme') || 'system';
  select.value = choice;
  for (const radio of document.querySelectorAll('.ky-appearance-radio')) radio.checked = radio.value === choice;
  applyThemeVariables('system');
  if (choice === 'legacy') {
    delete document.documentElement.dataset.kyTheme;
    document.documentElement.dataset.theme = 'legacy';
  } else if (choice !== 'system' && !choice.startsWith('busnes-') && findTheme(choice)) {
    delete document.documentElement.dataset.kyTheme;
    document.documentElement.dataset.theme = choice;
    applyThemeVariables(choice);
  } else {
    delete document.documentElement.dataset.theme;
    applyTheme(choice, { persist: false });
  }
}
select.addEventListener('change', () => { saveChoice('fixture-theme', select.value); render(); });
for (const radio of document.querySelectorAll('.ky-appearance-radio')) {
  radio.addEventListener('change', () => { saveChoice('fixture-theme', radio.value); render(); });
}
watchChoice('fixture-theme', render, () => !['system', null].includes(readChoice('fixture-theme')));
render();
for (const button of document.querySelectorAll('nav button:not(:disabled)')) {
  button.addEventListener('click', () => {
    document.querySelector('[aria-current]')?.removeAttribute('aria-current');
    button.setAttribute('aria-current', 'page');
  });
}
document.querySelector('#open').addEventListener('click', () => document.querySelector('dialog').showModal());
// The app rail, as a product renders /api/suite/apps: kytasks has no shipped mark, and
// appHref drops the script URL.
const suiteApps = [
  ['kypost', 'KyPost'], ['kycalendar', 'KyCalendar'], ['kydrive', 'KyDrive'], ['kynotes', 'KyNotes'],
  ['kymessage', 'KyMessages'], ['kypulse', 'KyPulse'], ['kytasks', 'KyTasks'], ['kyevil', 'KyEvil', 'javascript:alert(1)'],
];
for (const list of document.querySelectorAll('.ky-app-rail ul')) {
  for (const [id, name, url = `https://${id}.example.test/sso`] of suiteApps) {
    const href = appHref(url);
    if (!href) continue;
    const link = Object.assign(document.createElement('a'), { href, title: name });
    link.setAttribute('aria-label', name);
    if (id === 'kycalendar') link.setAttribute('aria-current', 'page');
    const img = Object.assign(document.createElement('img'), { src: appMark(id), alt: '', width: 24, height: 24 });
    link.append(img);
    const item = document.createElement('li');
    item.append(link);
    list.append(item);
  }
}
initMenuButtons();

// The storage meter, as an app renders it from its used and size figures (README "Storage meter").
for (const meter of document.querySelectorAll('.ky-storage[data-size]')) {
  const used = Number(meter.dataset.used), size = Number(meter.dataset.size), words = storageText(used, size);
  const bar = meter.querySelector('[role="meter"]');
  Object.entries({ 'aria-valuemax': size, 'aria-valuenow': Math.min(used, size), 'aria-valuetext': words }).forEach(([k, v]) => bar.setAttribute(k, v));
  meter.querySelector('.ky-storage-fill').style.width = `${storagePercent(used, size)}%`;
  meter.querySelector('p').textContent = words;
}
