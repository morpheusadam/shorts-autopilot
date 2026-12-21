// Library panel for the Reels look: liked, saved and recently watched shorts and videos.
// Costs nothing until it is opened: no timers, no polling. On open it paints the copy kept in
// chrome.storage.local, then re-reads the user's own YouTube page only if that copy is older than TTL.
// Loaded before reels.js, which calls SALibrary() once and places the button and panel in its shadow root.
globalThis.SALibrary = ({ el, icon, t, onToggle }) => {
  const KEY = 'library', TTL = 5 * 60e3, PAGE = 100, KEEP = 300, HIST_SHORTS = 40, HIST_VIDEOS = 20;
  const TABS = {
    liked: { label: 'libLiked', pages: ['/playlist?list=LL'], all: () => '/playlist?list=LL' },
    saved: { label: 'libSaved', pages: ['/playlist?list=YS', '/playlist?list=WL'], all: k => '/playlist?list=' + (k === 'shorts' ? 'YS' : 'WL') },
    history: { label: 'libHistory', pages: ['/feed/history'], all: () => '/feed/history' }
  };
  let store = null, tab = 'liked', kind = null, isOpen = false;
  const busy = {}, failed = {};

  // ---------- reading YouTube's own pages ----------
  const hash = s => { let h = 5381; for (const c of s) h = (h * 33 ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
  const secs = s => s.split(':').reduce((a, b) => a * 60 + +b, 0);
  const text = x => x?.content || x?.simpleText || x?.runs?.map(r => r.text).join('') || '';

  // item: { id, n: title, c: channel, v: views, d: duration, s: 1 short / 0 video / undefined unknown, i: cover url }
  function collect(node, out) {
    if (!node || typeof node !== 'object') return;
    if (Array.isArray(node)) { for (const x of node) collect(x, out); return; }
    for (const k in node) {
      const x = node[k];
      if (k === 'shortsLockupViewModel') {
        const id = x.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId;
        if (id) out.push({ id, s: 1, n: text(x.overlayMetadata?.primaryText),
          v: text(x.overlayMetadata?.secondaryText) || text(x.overlayMetadata?.secondRow?.metadataParts?.[0]?.text),
          i: x.thumbnailViewModel?.thumbnailViewModel?.image?.sources?.[0]?.url });
      } else if (k === 'lockupViewModel') {
        if (x.contentType !== 'LOCKUP_CONTENT_TYPE_VIDEO') continue;
        const m = x.metadata?.lockupMetadataViewModel;
        const parts = (m?.metadata?.contentMetadataViewModel?.metadataRows || []).flatMap(r => r.metadataParts || []).map(p => text(p.text)).filter(Boolean);
        const d = JSON.stringify(x.contentImage || '').match(/"text":"(\d+(?::\d\d)+)"/)?.[1] || '';
        out.push({ id: x.contentId, n: text(m?.title), c: parts[0], v: parts[1], d, s: d && secs(d) > 180 ? 0 : undefined });
      } else if (k === 'videoRenderer' || k === 'playlistVideoRenderer') {
        const d = text(x.lengthText);
        if (x.videoId) out.push({ id: x.videoId, n: text(x.title), c: text(x.longBylineText || x.shortBylineText), d, s: d && secs(d) > 180 ? 0 : undefined });
      } else collect(x, out);
    }
  }

  async function readPage(url) {
    const r = await fetch(url, { credentials: 'same-origin' });
    if (!r.ok) throw new Error('http ' + r.status);
    const h = await r.text();
    if (h.includes('"LOGGED_IN":false')) throw new Error('signedout');
    const a = h.indexOf('ytInitialData = '), b = h.indexOf(';</script>', a);
    if (a < 0 || b < 0) throw new Error('format');
    const items = [];
    const data = JSON.parse(h.slice(a + 16, b));
    collect(data.contents, items);
    return { items, account: hash(h.match(/"DATASYNC_ID":"([^"]+)"/)?.[1] || '') };
  }

  // Playlists don't say which entries are shorts. Only shorts have a vertical cover, so ask for its headers (no image data).
  const isShort = id => fetch('https://i.ytimg.com/vi/' + id + '/oardefault.jpg', { method: 'HEAD', credentials: 'omit' })
    .then(r => r.ok ? 1 : r.status === 404 ? 0 : undefined, () => undefined);

  async function load(name) {
    const pages = await Promise.all(TABS[name].pages.map(readPage));
    const old = new Map((store[name]?.items || []).map(x => [x.id, x]));
    const seen = new Set();
    let items = [];
    for (const p of pages) {
      const fresh = p.items.filter(x => !seen.has(x.id) && seen.add(x.id));
      items.push(...fresh);
      // YouTube sends the newest ~100. Keep older ones we already know, from the last shared entry on.
      if (name === 'liked' && p.items.length >= PAGE) {
        const prev = store[name]?.items || [];
        const cut = prev.findIndex(x => x.id === fresh[fresh.length - 1]?.id);
        if (cut >= 0) items.push(...prev.slice(cut + 1).filter(x => !seen.has(x.id)));
      }
    }
    if (name === 'history') {
      let s = 0, v = 0;
      items = items.filter(x => x.s === 1 ? s++ < HIST_SHORTS : v++ < HIST_VIDEOS);
    } else items = items.slice(0, KEEP);
    const unknown = items.filter(x => x.s === undefined && (x.s = old.get(x.id)?.s) === undefined);
    for (let i = 0; i < unknown.length; i += 8)
      await Promise.all(unknown.slice(i, i + 8).map(async x => { x.s = await isShort(x.id); }));
    const account = pages[0].account;
    if (store.account !== account) store = { account }; // another YouTube account: never show the previous one's lists
    store[name] = { at: Date.now(), items };
    await chrome.storage.local.set({ [KEY]: store });
  }

  async function refresh(name, force) {
    if (busy[name] || (!force && Date.now() - (store[name]?.at || 0) < TTL)) return;
    busy[name] = true; delete failed[name];
    if (isOpen && tab === name) paint();
    try { await load(name); }
    catch (e) {
      failed[name] = e.message === 'signedout' ? 'libSignedOut' : 'libError';
      if (e.message === 'signedout') { store = {}; chrome.storage.local.remove(KEY); }
    }
    busy[name] = false;
    if (isOpen && tab === name) paint();
  }

  // ---------- UI ----------
  const css = `
    .lib{position:fixed;z-index:2147483646;top:0;bottom:0;left:72px;width:min(400px,calc(100vw - 72px));display:none;flex-direction:column;
      background:var(--bg);color:var(--fg);border-right:1px solid var(--line);box-shadow:12px 0 40px rgba(0,0,0,.25);
      font:400 14px/1.4 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Vazirmatn,Tahoma,sans-serif}
    .lib.open{display:flex;animation:lib-in .18s ease-out}
    @keyframes lib-in{from{opacity:0;transform:translateX(-16px)}}
    .lib button{border:0;background:none;color:inherit;font:inherit;cursor:pointer}
    .lib :focus-visible{outline:2px solid #ff4d7d;outline-offset:-2px}
    .lib header{display:flex;align-items:center;gap:4px;padding:16px 12px 8px 20px;flex:none}
    .lib[dir=rtl] header{padding:16px 20px 8px 12px}
    .lib h2{flex:1;margin:0;font-size:20px;font-weight:700}
    .lib .ib{width:40px;height:40px;border-radius:50%;display:grid;place-items:center}
    .lib .ib:hover{background:var(--hover)}
    .lib .ib svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
    .lib .busy svg{animation:lib-spin .9s linear infinite}
    @keyframes lib-spin{to{transform:rotate(360deg)}}
    .lib .tabs{display:flex;border-bottom:1px solid var(--line);flex:none}
    .lib .tabs button{flex:1;height:44px;color:var(--muted);border-bottom:2px solid transparent;font-weight:600}
    .lib .tabs button[aria-pressed=true]{color:var(--fg);border-color:var(--fg)}
    .lib .bar{display:flex;align-items:center;gap:8px;padding:10px 12px;flex:none}
    .lib .bar button{height:32px;padding:0 14px;border-radius:16px;background:var(--hover);font-weight:600;font-size:13px}
    .lib .bar button[aria-pressed=true]{background:var(--fg);color:var(--bg)}
    .lib .all{margin-inline-start:auto;color:var(--muted);font-size:13px;text-decoration:none;padding:8px 4px}
    .lib .all:hover{color:var(--fg);text-decoration:underline}
    .lib .body{flex:1;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--line) transparent}
    .lib .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:2px}
    .lib .tile{position:relative;aspect-ratio:9/16;background:var(--line);overflow:hidden;color:#fff}
    .lib img{width:100%;height:100%;object-fit:cover;display:block}
    .lib .tile:hover img{opacity:.8}
    .lib .tile span{position:absolute;inset:auto 0 0;padding:22px 6px 6px;font-size:12px;line-height:1.35;
      background:linear-gradient(transparent,rgba(0,0,0,.75))}
    .lib .tile b{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-weight:600}
    .lib .tile i{font-style:normal;opacity:.85;font-size:11px}
    .lib .row{display:flex;gap:12px;padding:8px 12px;color:inherit;text-decoration:none}
    .lib .row:hover{background:var(--hover)}
    .lib .th{position:relative;width:136px;aspect-ratio:16/9;flex:none;border-radius:8px;overflow:hidden;background:var(--line)}
    .lib .th em{position:absolute;right:4px;bottom:4px;padding:1px 5px;border-radius:4px;background:rgba(0,0,0,.8);color:#fff;font:600 11px/1.4 "Segoe UI",sans-serif}
    .lib .tx{min-width:0;flex:1}
    .lib .tx b{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;font-weight:600}
    .lib .tx small{display:block;margin-top:4px;color:var(--muted);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .lib .msg{padding:48px 24px;text-align:center;color:var(--muted)}
    .lib .note{padding:8px 16px;color:var(--muted);font-size:13px}
    @media (min-width:1264px){.lib{left:244px}}
    @media (max-width:767px){
      .lib{top:auto;left:0;right:0;bottom:50px;width:auto;height:min(78vh,calc(100vh - 90px));border-right:0;border-top:1px solid var(--line);border-radius:16px 16px 0 0;overflow:hidden}
      @keyframes lib-in{from{opacity:0;transform:translateY(24px)}}
    }
    @media (prefers-reduced-motion:reduce){.lib,.lib *{animation:none!important}}
  `;
  const ICON = {
    refresh: [['path', { d: 'M20 11a8 8 0 1 0-1.2 5.2M20 4.5V11h-6.5' }]],
    close: [['path', { d: 'm6 6 12 12M18 6 6 18' }]]
  };
  const btn = (cls, label, kids, fn) => {
    const b = el('button', { type: 'button', class: cls }, kids);
    if (label) { b.title = label; b.setAttribute('aria-label', label); }
    b.addEventListener('click', fn);
    return b;
  };
  const reBtn = btn('ib', t('libRefresh'), [icon(ICON.refresh)], () => refresh(tab, true));
  const tabBtns = Object.fromEntries(Object.entries(TABS).map(([k, v]) => [k, btn('', '', [t(v.label)], () => show(k))]));
  const kindBtns = { shorts: btn('', '', [], () => pick('shorts')), videos: btn('', '', [], () => pick('videos')) };
  const all = el('a', { class: 'all' }, [t('libAll')]);
  const body = el('div', { class: 'body' });
  const panel = el('section', { class: 'lib', role: 'dialog', 'aria-label': t('railLibrary'), dir: chrome.i18n.getMessage('@@bidi_dir') || 'ltr' }, [
    el('header', {}, [el('h2', {}, [t('railLibrary')]), reBtn, btn('ib', t('libClose'), [icon(ICON.close)], () => toggle(false))]),
    el('div', { class: 'tabs' }, Object.values(tabBtns)),
    el('div', { class: 'bar' }, [kindBtns.shorts, kindBtns.videos, all]),
    body
  ]);

  const img = (src, fallback) => {
    const i = el('img', { loading: 'lazy', decoding: 'async', alt: '' });
    if (fallback) i.addEventListener('error', () => { i.src = fallback; }, { once: true });
    i.src = src;
    return i;
  };
  const tile = x => {
    const cover = 'https://i.ytimg.com/vi_webp/' + x.id + '/oardefault.webp';
    return el('a', { class: 'tile', href: '/shorts/' + x.id, title: x.n || '' }, [
      img(x.i || cover, x.i ? cover : 'https://i.ytimg.com/vi/' + x.id + '/hqdefault.jpg'),
      el('span', {}, [el('b', { dir: 'auto' }, [x.n || '']), el('i', {}, [x.v || ''])])]);
  };
  const row = x => el('a', { class: 'row', href: '/watch?v=' + x.id, title: x.n || '' }, [
    el('span', { class: 'th' }, [img('https://i.ytimg.com/vi/' + x.id + '/mqdefault.jpg'), ...(x.d ? [el('em', {}, [x.d])] : [])]),
    el('span', { class: 'tx' }, [el('b', { dir: 'auto' }, [x.n || '']), el('small', { dir: 'auto' }, [[x.c, x.v].filter(Boolean).join(' · ')])])]);

  function paint() {
    const items = store[tab]?.items;
    const list = { shorts: [], videos: [] };
    (items || []).forEach(x => list[x.s === 1 ? 'shorts' : 'videos'].push(x));
    const k = kind || (list.shorts.length || !list.videos.length ? 'shorts' : 'videos');
    for (const n in tabBtns) tabBtns[n].setAttribute('aria-pressed', String(n === tab));
    for (const n in kindBtns) {
      kindBtns[n].setAttribute('aria-pressed', String(n === k));
      kindBtns[n].textContent = t(n === 'shorts' ? 'libShorts' : 'libVideos') + (items ? ' ' + list[n].length : '');
    }
    all.href = TABS[tab].all(k);
    reBtn.classList.toggle('busy', !!busy[tab]);
    const kids = [];
    if (failed[tab]) kids.push(el('div', { class: items ? 'note' : 'msg', role: 'status' }, [t(failed[tab])]));
    if (list[k].length) kids.push(el('div', { class: k === 'shorts' ? 'grid' : '' }, list[k].map(k === 'shorts' ? tile : row)));
    else if (items) kids.push(el('div', { class: 'msg' }, [t('libEmpty')]));
    else if (busy[tab]) kids.push(el('div', { class: 'msg', role: 'status' }, [t('libLoading')]));
    const y = body.scrollTop;
    body.replaceChildren(...kids);
    body.scrollTop = y;
  }
  function pick(k) { kind = k; body.scrollTop = 0; paint(); }
  function show(name) { tab = name; kind = null; body.scrollTop = 0; paint(); refresh(name); }

  const outside = e => { if (!e.composedPath().includes(panel.getRootNode().host)) toggle(false); };
  async function toggle(on = !isOpen) {
    if (on === isOpen) return;
    isOpen = on;
    panel.classList.toggle('open', on);
    onToggle(on);
    if (!on) {
      document.removeEventListener('pointerdown', outside, true);
      body.replaceChildren(); // free the covers
      return;
    }
    document.addEventListener('pointerdown', outside, true);
    const v = await chrome.storage.local.get(KEY);
    if (!isOpen) return;
    store = v[KEY] || {};
    show(tab);
    tabBtns[tab].focus({ preventScroll: true });
  }
  // keep YouTube's shortcuts and wheel-to-next-short away from the panel
  ['keydown', 'keyup', 'keypress', 'wheel'].forEach(ev => panel.addEventListener(ev, e => {
    e.stopPropagation();
    if (ev === 'keydown' && e.key === 'Escape') toggle(false);
  }, { passive: true }));

  return { css, panel, toggle };
};
