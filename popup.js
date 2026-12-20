const $ = id => document.getElementById(id);
const msg = k => chrome.i18n.getMessage(k) || k;

document.documentElement.dir = chrome.i18n.getMessage('@@bidi_dir') || 'ltr';
document.documentElement.lang = chrome.i18n.getUILanguage();
document.querySelectorAll('[data-i18n]').forEach(el => el.textContent = msg(el.dataset.i18n));
document.querySelectorAll('[data-sec]').forEach(o => o.textContent = msg('secs').replace('#', o.value));
document.querySelectorAll('[data-i18n-title]').forEach(el => el.title = msg(el.dataset.i18nTitle));

const save = (k, v) => chrome.storage.sync.set({ [k]: v });

function paint(s) {
  $('enabled').checked = s.enabled;
  $('status').textContent = msg(s.enabled ? 'statusOn' : 'statusOff');
  $('status').classList.toggle('on', s.enabled);
  $('opts').classList.toggle('disabled', !s.enabled);
  document.querySelectorAll('#loops button').forEach(b => b.setAttribute('aria-checked', String(+b.dataset.v === s.loops)));
  $('delay').value = s.delay;
  $('delayOut').textContent = s.delay ? msg('secs').replace('#', s.delay.toFixed(1)) : msg('instant');
  $('maxSec').value = String(s.maxSec);
  $('skipAds').checked = s.skipAds;
  $('pill').checked = s.pill;
  $('reels').checked = s.reels;
  $('breakEvery').value = String(s.breakEvery);
}

chrome.storage.sync.get(DEFAULTS, paint);
chrome.storage.onChanged.addListener((c, area) => { if (area === 'sync') chrome.storage.sync.get(DEFAULTS, paint); });

$('enabled').addEventListener('change', e => save('enabled', e.target.checked));
document.querySelectorAll('#loops button').forEach(b => {
  b.setAttribute('role', 'radio');
  b.addEventListener('click', () => save('loops', +b.dataset.v));
});
$('delay').addEventListener('input', e => save('delay', +e.target.value));
$('maxSec').addEventListener('change', e => save('maxSec', +e.target.value));
$('skipAds').addEventListener('change', e => save('skipAds', e.target.checked));
$('pill').addEventListener('change', e => save('pill', e.target.checked));
$('reels').addEventListener('change', e => save('reels', e.target.checked));
$('breakEvery').addEventListener('change', e => save('breakEvery', +e.target.value));

chrome.storage.local.get({ day: '', count: 0 }, v => {
  $('today').textContent = v.day === new Date().toLocaleDateString('sv') ? v.count : 0;
});

// show the user's real shortcut, and open Chrome's shortcut page to change it
chrome.commands.getAll(cmds => {
  const c = cmds.find(x => x.name === 'toggle-autopilot');
  if (c && c.shortcut) $('keys').replaceChildren(...c.shortcut.split('+').flatMap((k, i) => { const b = document.createElement('kbd'); b.textContent = k; return i ? ['+', b] : [b]; }));
  else if (c) $('keys').textContent = msg('setShortcut');
});
$('keys').addEventListener('click', e => { e.preventDefault(); chrome.tabs.create({ url: 'chrome://extensions/shortcuts' }); });
