// Reels look: on YouTube Shorts, hide YouTube's top bar and guide, make the player as tall as the window,
// and add a clean side rail (wide window) or bottom tab bar (narrow window). Toggle: setting "reels".
(() => {
  const t = k => chrome.i18n.getMessage(k) || k;
  let S = { enabled: true, reels: true };
  const SVG = 'http://www.w3.org/2000/svg';

  // ---------- page CSS (scoped to html[sa-reels], so nothing changes when it's off) ----------
  const pageCss = document.createElement('style');
  pageCss.id = 'sa-reels-css';
  pageCss.textContent = `
    html[sa-reels]{--sa-rail:72px;--sa-bar:0px}
    @media (min-width:1264px){html[sa-reels]{--sa-rail:244px}}
    @media (max-width:767px){html[sa-reels]{--sa-rail:0px;--sa-bar:50px}}
    html[sa-reels] #masthead-container,html[sa-reels] tp-yt-app-drawer#guide,
    html[sa-reels] ytd-mini-guide-renderer{display:none!important}
    html[sa-reels] ytd-app{--ytd-masthead-height:0px!important;--ytd-current-guide-width:0px!important;
      --ytd-mini-guide-width:0px!important;--app-drawer-width:0px!important}
    html[sa-reels] ytd-page-manager{margin-left:var(--sa-rail)!important;margin-top:0!important}
    html[sa-reels] ytd-shorts{--ytd-shorts-player-height-subtraction:-80px!important}
    @media (max-width:767px){
      html[sa-reels] ytd-shorts{--ytd-shorts-player-height-subtraction:calc(var(--sa-bar) - 96px)!important}
      html[sa-reels] ytd-shorts .navigation-container{display:none!important}
      html[sa-reels] ytd-shorts{margin-top:0!important}
      html[sa-reels] ytd-shorts #shorts-container{margin:0!important;padding:0!important;justify-content:flex-start!important}
      html[sa-reels] ytd-shorts #shorts-inner-container{width:100vw!important;flex:none!important}
      html[sa-reels] ytd-shorts #shorts-container>div:not([id]){display:none!important}
      html[sa-reels] ytd-shorts #player-container,html[sa-reels] ytd-shorts #shorts-player,
      html[sa-reels] ytd-shorts .short-video-container{border-radius:0!important}
      html[sa-reels] ytd-shorts .reel-video-in-sequence-new,html[sa-reels] ytd-shorts ytd-reel-video-renderer{--ytd-shorts-player-width:100vw!important}
      html[sa-reels] ytd-shorts,html[sa-reels] ytd-shorts #shorts-container{width:100vw!important;max-width:100vw!important}
      html[sa-reels] ytd-shorts video{object-fit:cover!important}
      html[sa-reels] div#sa-pill{top:12px!important;bottom:auto!important;left:12px!important}
    }
    html[sa-reels] #sa-pill{left:calc(var(--sa-rail) + 16px)!important;bottom:calc(var(--sa-bar) + 16px)!important}
  `;

  // ---------- rail / tab bar (closed shadow DOM, built with DOM calls for Trusted Types) ----------
  const el = (tag, attrs = {}, kids = [], ns) => {
    const e = ns ? document.createElementNS(ns, tag) : document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
    kids.forEach(k => e.append(k));
    return e;
  };
  const icon = parts => el('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' },
    parts.map(([tag, a]) => el(tag, a, [], SVG)), SVG);
  const ICONS = {
    home: [['path', { d: 'M3.5 10.2 12 3.5l8.5 6.7V20a.5.5 0 0 1-.5.5h-5v-6.2h-6v6.2H4a.5.5 0 0 1-.5-.5z' }]],
    search: [['circle', { cx: 10.8, cy: 10.8, r: 6.8 }], ['path', { d: 'm16 16 4.5 4.5' }]],
    reels: [['rect', { x: 3, y: 3, width: 18, height: 18, rx: 5 }], ['path', { d: 'M3.5 8.2h17M8.6 3.4l2.6 4.8M14.4 3.4 17 8.2' }],
            ['path', { d: 'm10 11.2 4.6 2.8-4.6 2.8z', class: 'fill' }]],
    subs: [['rect', { x: 3, y: 8, width: 18, height: 13, rx: 3 }], ['path', { d: 'M5.5 5h13M8 2.5h8' }],
           ['path', { d: 'm10.4 11.6 4 2.9-4 2.9z', class: 'fill' }]],
    you: [['circle', { cx: 12, cy: 8.2, r: 4.2 }], ['path', { d: 'M4 20.6c.6-3.7 3.9-5.9 8-5.9s7.4 2.2 8 5.9' }]],
    long: [['rect', { x: 2.5, y: 5, width: 19, height: 14, rx: 3.5 }], ['path', { d: 'm10 9.2 5 2.8-5 2.8z', class: 'fill' }]],
    library: [['path', { d: 'M6 3.5h12a.5.5 0 0 1 .5.5v16.5L12 15.6l-6.5 4.9V4a.5.5 0 0 1 .5-.5z' }]],
    auto: [['path', { d: 'M13.2 2.8 5 13.6h6.2l-1 7.6 8.3-10.8h-6.2z' }]]
  };
  const host = el('div', { id: 'sa-rail' });
  host.style.cssText = 'display:none';
  const root = host.attachShadow({ mode: 'closed' });
  const css = el('style');
  css.textContent = `
    :host{--bg:#fff;--fg:#000;--line:#dbdbdb;--hover:rgba(0,0,0,.05);--muted:#737373;--panel:#fff}
    :host([dark]){--bg:#000;--fg:#f5f5f5;--line:#262626;--hover:rgba(255,255,255,.1);--muted:#a8a8a8;--panel:#121212}
    *{box-sizing:border-box}
    nav{position:fixed;z-index:2147483645;top:0;left:0;bottom:0;width:72px;display:flex;flex-direction:column;gap:4px;
      padding:26px 12px 20px;background:var(--bg);color:var(--fg);border-right:1px solid var(--line);
      font:400 16px/1 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Vazirmatn,Tahoma,sans-serif}
    .brand{display:flex;align-items:center;gap:12px;height:48px;padding:0 6px;margin-bottom:22px;color:var(--fg);text-decoration:none}
    .logo{width:36px;height:36px;flex:none;border-radius:10px;display:grid;place-items:center;
      background:linear-gradient(135deg,#ff005c 0%,#ff4d7d 45%,#ff8c00 100%)}
    .logo svg{width:18px;height:18px;fill:#fff;stroke:none}
    .word{font:700 17px/1 "Segoe Script","Brush Script MT",cursive;letter-spacing:.2px;white-space:nowrap}
    .item{display:flex;align-items:center;gap:16px;height:48px;padding:0 12px;border:0;border-radius:10px;background:none;
      color:inherit;font:inherit;text-decoration:none;cursor:pointer;width:100%;text-align:start;transition:background .15s}
    .item:hover{background:var(--hover)} .item:active{transform:scale(.97)}
    .item:focus-visible{outline:2px solid #ff4d7d;outline-offset:-2px}
    .item svg{width:26px;height:26px;flex:none;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;transition:transform .15s}
    .item:hover svg{transform:scale(1.06)}
    .item svg .fill{fill:currentColor;stroke:none}
    .item[aria-current="page"]{font-weight:700} .item[aria-current="page"] svg{stroke-width:2.6}
    .lbl,.word{display:none}
    .spacer{flex:1}
    .auto .badge{margin-inline-start:auto;width:34px;height:20px;border-radius:10px;background:var(--line);position:relative;flex:none;transition:background .2s}
    .auto .badge::after{content:"";position:absolute;top:2px;inset-inline-start:2px;width:16px;height:16px;border-radius:50%;background:#fff;transition:inset-inline-start .2s;box-shadow:0 1px 3px rgba(0,0,0,.3)}
    .auto[aria-pressed="true"] svg{stroke:url(#g);color:#ff4d7d}
    .auto[aria-pressed="true"] .badge{background:linear-gradient(135deg,#ff005c,#ff8c00)}
    .auto[aria-pressed="true"] .badge::after{inset-inline-start:16px}
    .auto .badge{display:none}
    .search{position:fixed;z-index:2147483646;top:12px;left:84px;width:min(400px,calc(100vw - 100px));display:none;
      background:var(--panel);color:var(--fg);border:1px solid var(--line);border-radius:14px;padding:10px;box-shadow:0 10px 40px rgba(0,0,0,.3)}
    .search.open{display:block}
    .search input{width:100%;height:40px;border:0;border-radius:10px;padding:0 14px;background:var(--hover);color:var(--fg);
      font:16px -apple-system,"Segoe UI",Roboto,Vazirmatn,Tahoma,sans-serif;outline:none}
    .search input::placeholder{color:var(--muted)}
    @media (min-width:1264px){
      nav{width:244px;padding:26px 12px 20px}
      .lbl,.word{display:inline} .auto .badge{display:block}
      .search{left:256px}
    }
    @media (max-width:767px){
      nav{top:auto;right:0;width:auto;height:50px;flex-direction:row;justify-content:space-around;align-items:center;
        padding:0 4px;border-right:0;border-top:1px solid var(--line);gap:0}
      .brand,.spacer{display:none}
      .item{width:auto;padding:0 8px;height:44px} .lbl{display:none}
      a.item[data-k=railYou]{display:none}
      .search{top:auto;bottom:62px;left:12px;width:calc(100vw - 24px)}
    }
    @media (prefers-reduced-motion:reduce){*{transition:none!important}}
  `;
  // gradient used by the "on" autopilot icon
  const defs = el('svg', { width: 0, height: 0, style: 'position:absolute', 'aria-hidden': 'true' }, [
    el('defs', {}, [el('linearGradient', { id: 'g', x1: 0, y1: 0, x2: 1, y2: 1 }, [
      el('stop', { offset: '0', 'stop-color': '#ff005c' }, [], SVG), el('stop', { offset: '1', 'stop-color': '#ff8c00' }, [], SVG)], SVG)], SVG)], SVG);

  const link = (k, href, ic) => el('a', { class: 'item', href, 'data-k': k, title: t(k) }, [icon(ICONS[ic]), el('span', { class: 'lbl' }, [t(k)])]);
  const logo = el('span', { class: 'logo' }, [el('svg', { viewBox: '0 0 24 24' }, [el('path', { d: 'M8 5.5v13l10.5-6.5z' }, [], SVG)], SVG)]);
  const brand = el('a', { class: 'brand', href: '/shorts', title: t('extName') }, [logo, el('span', { class: 'word' }, [t('extName')])]);
  const searchBtn = el('button', { class: 'item', type: 'button', title: t('railSearch') }, [icon(ICONS.search), el('span', { class: 'lbl' }, [t('railSearch')])]);
  const autoBtn = el('button', { class: 'item auto', type: 'button', title: t('railAuto') + ' (Alt+A)' },
    [icon(ICONS.auto), el('span', { class: 'lbl' }, [t('railAuto')]), el('span', { class: 'badge' })]);
  const libBtn = el('button', { class: 'item', type: 'button', title: t('railLibrary'), 'aria-expanded': 'false' },
    [icon(ICONS.library), el('span', { class: 'lbl' }, [t('railLibrary')])]);
  const library = SALibrary({ el, icon, t, onToggle: on => {
    libBtn.setAttribute('aria-expanded', String(on));
    if (on) panel.classList.remove('open'); else libBtn.focus({ preventScroll: true });
  } });
  css.textContent += library.css;
  libBtn.addEventListener('click', () => library.toggle());
  // back to long videos: the last one watched in this tab, else YouTube's home page
  const LONG = 'sa-last-long';
  const longLink = link('railLong', '/', 'long');
  const nav = el('nav', { 'aria-label': t('extName') }, [
    brand, link('railHome', '/', 'home'), searchBtn, link('railReels', '/shorts', 'reels'), longLink, libBtn,
    link('railSubs', '/feed/subscriptions', 'subs'), autoBtn, el('span', { class: 'spacer' }), link('railYou', '/feed/you', 'you')
  ]);
  const input = el('input', { type: 'search', placeholder: t('searchPh'), 'aria-label': t('searchPh'), enterkeyhint: 'search' });
  const panel = el('form', { class: 'search', role: 'search' }, [input]);
  root.append(css, defs, nav, panel, library.panel);
  document.documentElement.appendChild(host);

  searchBtn.addEventListener('click', () => {
    panel.classList.toggle('open');
    if (panel.classList.contains('open')) { library.toggle(false); input.focus(); }
  });
  // keep YouTube's keyboard shortcuts (k, f, space…) away from the search box
  ['keydown', 'keyup', 'keypress'].forEach(ev => input.addEventListener(ev, e => {
    e.stopPropagation();
    if (ev === 'keydown' && e.key === 'Escape') panel.classList.remove('open');
  }));
  panel.addEventListener('submit', e => {
    e.preventDefault();
    const q = input.value.trim();
    if (q) location.assign('/results?search_query=' + encodeURIComponent(q));
  });
  autoBtn.addEventListener('click', () => chrome.storage.sync.set({ enabled: !S.enabled }));

  function render() {
    const on = S.reels && location.pathname.startsWith('/shorts');
    const html = document.documentElement;
    if (on) {
      if (!pageCss.isConnected) (document.head || html).appendChild(pageCss);
      html.setAttribute('sa-reels', '');
    } else html.removeAttribute('sa-reels');
    host.style.display = on ? 'block' : 'none';
    if (!on) {
      panel.classList.remove('open'); library.toggle(false);
      if (location.pathname === '/watch') sessionStorage.setItem(LONG, location.pathname + location.search);
      return;
    }
    longLink.href = sessionStorage.getItem(LONG) || '/';
    host.toggleAttribute('dark', html.hasAttribute('dark'));
    autoBtn.setAttribute('aria-pressed', String(!!S.enabled));
    nav.querySelectorAll('a.item').forEach(a => {
      const p = a.getAttribute('href');
      const cur = p === '/shorts' ? location.pathname.startsWith('/shorts') : location.pathname === p;
      if (cur) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
  }

  chrome.storage.sync.get({ enabled: true, reels: true }, v => { S = v; render(); });
  chrome.storage.onChanged.addListener((c, area) => {
    if (area !== 'sync') return;
    for (const k in c) S[k] = c[k].newValue;
    render();
  });
  // YouTube is a single-page app: re-check after every in-app navigation (and as a cheap fallback)
  document.addEventListener('yt-navigate-finish', render);
  setInterval(render, 1000);
})();
