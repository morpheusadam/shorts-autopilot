// Shorts Autopilot: when a YouTube Short ends, go to the next one. Settings live in chrome.storage.sync.
(() => {
  const DEFAULTS = { enabled: true, loops: 1, delay: 0.6, maxSec: 0, skipAds: true, pill: true, reels: true, breakEvery: 0 };
  const t = (k, ...a) => chrome.i18n.getMessage(k, a) || k;
  let S = { ...DEFAULTS };
  let curId = null, lastT = 0, loopsDone = 0, watched = 0, lastTick = 0;
  let pending = null, sinceBreak = 0, onBreak = false, adSeen = 0, hold = null;

  // ---------- on-page pill (shadow DOM, so YouTube styles can't touch it) ----------
  const host = document.createElement('div'); host.id = 'sa-pill';
  host.style.cssText = 'position:fixed;left:16px;bottom:16px;z-index:2147483646;display:none';
  const root = host.attachShadow({ mode: 'closed' });
  // built with DOM calls: YouTube enforces Trusted Types, so innerHTML is blocked
  const el = (tag, cls, kids = [], ns) => {
    const e = ns ? document.createElementNS(ns, tag) : document.createElement(tag);
    if (cls) e.setAttribute('class', cls);
    kids.forEach(k => e.append(k));
    return e;
  };
  const SVG = 'http://www.w3.org/2000/svg';
  const circle = cls => { const c = el('circle', cls, [], SVG);
    Object.entries({ cx: 13, cy: 13, r: 11, fill: 'none', 'stroke-width': 2.5, 'stroke-dasharray': 69.1, 'stroke-dashoffset': cls === 'fg' ? 69.1 : 0 })
      .forEach(([k, v]) => c.setAttribute(k, v)); return c; };
  const svg = el('svg', '', [circle('bg'), circle('fg')], SVG); svg.setAttribute('viewBox', '0 0 26 26');
  const style = el('style'); style.textContent = `
    .pill{display:flex;align-items:center;gap:8px;height:36px;padding:0 14px 0 6px;border:0;border-radius:18px;
      background:rgba(15,15,15,.78);color:#fff;font:600 13px/1 Roboto,"Segoe UI",Tahoma,sans-serif;cursor:pointer;
      backdrop-filter:blur(10px);box-shadow:0 4px 18px rgba(0,0,0,.35);transition:background .2s,transform .15s;user-select:none}
    .pill:hover{background:rgba(40,40,40,.9)} .pill:active{transform:scale(.96)}
    .pill:focus-visible{outline:2px solid #ff4d7d;outline-offset:2px}
    .ring{width:26px;height:26px;position:relative;flex:none}
    .ring svg{position:absolute;inset:0;transform:rotate(-90deg)}
    .ring .bg{stroke:rgba(255,255,255,.18)} .ring .fg{stroke:#ff4d7d;stroke-linecap:round}
    .ring .dot{position:absolute;inset:8px;border-radius:50%;background:linear-gradient(135deg,#ff005c,#ff8c00)}
    .off .ring .dot{background:#777} .off .fg{opacity:0}
    .count{opacity:.6;font-weight:500;font-size:12px}
    .card{position:fixed;inset:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);
      font:14px/1.5 Roboto,"Segoe UI",Tahoma,sans-serif}
    .card[hidden]{display:none}
    .box{background:#1f1f1f;color:#fff;border-radius:20px;padding:26px 28px;max-width:320px;text-align:center;box-shadow:0 10px 40px rgba(0,0,0,.5)}
    .box h3{margin:0 0 6px;font-size:18px} .box p{margin:0 0 18px;opacity:.75}
    .box button{border:0;border-radius:18px;padding:9px 18px;margin:0 4px;font:600 13px Roboto,"Segoe UI",Tahoma,sans-serif;cursor:pointer}
    .go{background:linear-gradient(135deg,#ff005c,#ff8c00);color:#fff} .stop{background:#3a3a3a;color:#fff}
    @media (prefers-reduced-motion:reduce){.pill{transition:none}}
  `;
  const box = el('div', 'box', [el('h3'), el('p'), el('button', 'go'), el('button', 'stop')]);
  box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true');
  const cardEl = el('div', 'card', [box]); cardEl.hidden = true;
  root.append(style, el('button', 'pill', [el('span', 'ring', [svg, el('span', 'dot')]), el('span', 'label'), el('span', 'count')]), cardEl);
  const pill = root.querySelector('.pill'), label = root.querySelector('.label'), count = root.querySelector('.count');
  const fg = root.querySelector('.fg'), card = root.querySelector('.card');
  root.querySelector('.go').textContent = t('breakContinue');
  root.querySelector('.stop').textContent = t('breakStop');
  pill.addEventListener('click', () => chrome.storage.sync.set({ enabled: !S.enabled }));
  root.querySelector('.go').addEventListener('click', () => endBreak(true));
  root.querySelector('.stop').addEventListener('click', () => { chrome.storage.sync.set({ enabled: false }); endBreak(false); });
  document.documentElement.appendChild(host);

  function render() {
    pill.classList.toggle('off', !S.enabled);
    label.textContent = S.enabled ? t('pillOn') : t('pillOff');
    pill.title = t('pillHint');
    pill.setAttribute('aria-pressed', String(S.enabled));
    if (!pending) progress(0);
  }
  function progress(f) { fg.style.strokeDashoffset = String(69.1 * (1 - f)); }

  chrome.storage.sync.get(DEFAULTS, v => { S = v; render(); });
  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== 'sync') return;
    for (const k in c) S[k] = c[k].newValue;
    if (!S.enabled) cancel();
    render();
  });

  // ---------- stats: shorts watched today (stored only in this browser) ----------
  let today = 0;
  const day = () => new Date().toLocaleDateString('sv');
  chrome.storage.local.get({ day: day(), count: 0 }, v => { today = v.day === day() ? v.count : 0; showCount(); });
  function showCount() { count.textContent = today ? '· ' + today : ''; }
  function bump() { today++; showCount(); chrome.storage.local.set({ day: day(), count: today }); }

  // ---------- player helpers ----------
  const activeRenderer = () => document.querySelector('ytd-reel-video-renderer[is-active]');
  function activeVideo() {
    const r = activeRenderer();
    return (r && r.querySelector('video')) || document.querySelector('#shorts-player video') || document.querySelector('ytd-shorts video');
  }
  function isAd() {
    const r = activeRenderer();
    return !!(r && r.querySelector('ytd-ad-slot-renderer, ytd-in-feed-ad-layout-renderer, ytd-reel-player-overlay-renderer [class*="ad-badge"]'));
  }
  function next() {
    const b = document.querySelector('#navigation-button-down button, #navigation-button-down [role="button"], ' +
      'button[aria-label="Next video"], button[aria-label="ویدیوی بعدی"]');
    if (b) { b.click(); return; }
    const ev = { key: 'ArrowDown', code: 'ArrowDown', keyCode: 40, which: 40, bubbles: true };
    document.dispatchEvent(new KeyboardEvent('keydown', ev));
    document.dispatchEvent(new KeyboardEvent('keyup', ev));
  }

  // ---------- advancing (with countdown ring) ----------
  function advance(id) {
    if (pending) return;
    if (S.breakEvery > 0 && ++sinceBreak >= S.breakEvery) { sinceBreak = 0; return startBreak(); }
    const ms = Math.max(0, S.delay * 1000), t0 = performance.now();
    pending = { raf: 0 };
    const step = () => {
      if (!pending) return;
      if (location.pathname !== id) return cancel();          // user scrolled away themselves
      const f = ms ? Math.min(1, (performance.now() - t0) / ms) : 1;
      progress(f);
      if (f >= 1) { cancel(); next(); return; }
      pending.raf = requestAnimationFrame(step);
    };
    step();
    if (pending && ms) pending.timer = setTimeout(() => { if (pending && location.pathname === id) { cancel(); next(); } }, ms + 400); // rAF is throttled in background tabs
  }
  function cancel() { if (pending) { cancelAnimationFrame(pending.raf); clearTimeout(pending.timer); pending = null; } progress(0); }

  function startBreak() {
    onBreak = true;
    const v = activeVideo(); if (v) v.pause();
    root.querySelector('h3').textContent = t('breakTitle');
    root.querySelector('p').textContent = t('breakBody', String(S.breakEvery));
    card.hidden = false;
    root.querySelector('.go').focus();
  }
  function endBreak(go) {
    card.hidden = true; onBreak = false;
    if (go) next(); else { const v = activeVideo(); if (v) v.play(); }
  }

  // ---------- main loop ----------
  setInterval(() => {
    const onShorts = location.pathname.startsWith('/shorts/');
    host.style.display = onShorts && S.pill ? 'block' : 'none';
    if (!onShorts) { curId = null; cancel(); return; }

    const id = location.pathname, now = performance.now();
    const dt = lastTick ? Math.min((now - lastTick) / 1000, 1) : 0; lastTick = now;
    if (id !== curId) {                                   // a new short is on screen
      curId = id; lastT = 0; loopsDone = 0; watched = 0; adSeen = 0; hold = null; cancel(); bump();
    }
    const v = activeVideo();
    if (!S.enabled || onBreak || pending || hold === id || !v || !v.duration || isNaN(v.duration)) return;
    if (!v.paused) watched += dt;

    if (S.skipAds && isAd()) { if ((adSeen += dt) > 1) advance(id); return; }

    const tt = v.currentTime, d = v.duration;
    if (lastT > d - 1.2 && tt < 0.6 && !v.seeking) loopsDone++;   // Shorts loop instead of firing "ended"
    lastT = tt;
    const lastLoop = loopsDone + 1 >= S.loops;
    const atEnd = v.ended || loopsDone >= S.loops || (lastLoop && tt >= d - 0.25 && !v.paused);
    const tooLong = S.maxSec > 0 && watched >= S.maxSec;
    if (atEnd || tooLong) advance(id);
  }, 150);

  // Esc cancels a pending jump; Alt+A toggles on the page too
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && pending) { cancel(); hold = curId; e.stopPropagation(); }   // stay on this short
    if (e.altKey && !e.shiftKey && !e.ctrlKey && e.code === 'KeyA' && location.pathname.startsWith('/shorts/')) {
      chrome.storage.sync.set({ enabled: !S.enabled }); e.preventDefault();
    }
  }, true);
})();
