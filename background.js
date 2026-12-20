importScripts('defaults.js');

function paint(enabled) {
  chrome.action.setIcon({ path: enabled
    ? { 16: 'icons/icon16.png', 32: 'icons/icon32.png' }
    : { 16: 'icons/off16.png', 32: 'icons/off32.png' } });
  chrome.action.setBadgeText({ text: enabled ? '' : 'OFF' });
  chrome.action.setBadgeBackgroundColor({ color: '#5f6368' });
}

function refresh() { chrome.storage.sync.get(DEFAULTS, s => paint(s.enabled)); }
chrome.runtime.onInstalled.addListener(refresh);
chrome.runtime.onStartup.addListener(refresh);
chrome.storage.onChanged.addListener((c, area) => { if (area === 'sync' && c.enabled) paint(c.enabled.newValue); });

chrome.commands.onCommand.addListener(cmd => {
  if (cmd !== 'toggle-autopilot') return;
  chrome.storage.sync.get(DEFAULTS, s => chrome.storage.sync.set({ enabled: !s.enabled }));
});
