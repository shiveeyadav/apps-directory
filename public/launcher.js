// "More apps" menu for every Saint Michael app. Add one line to an app's page:
//   <script src="https://saintmichael-apps.shipvolta.com/launcher.js" data-app="headsmith" defer></script>
// Options on the script tag: data-position="bottom-left|bottom-right|top-right" (default bottom-left),
// data-offset="80" (px from the edge, e.g. to sit above a sticky footer), data-theme="dark" for dark apps.
// Shows only apps that are listed in the directory, never the current one. Styles live in a shadow root,
// so they cannot clash with the app.
(() => {
  const me = document.currentScript; if (!me || window.__smApps) return; window.__smApps = true;
  const BASE = new URL(me.src).origin, APP = me.dataset.app || '', POS = me.dataset.position || 'bottom-left',
    OFF = Math.max(0, +me.dataset.offset || 16), DARK = me.dataset.theme === 'dark';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const start = async () => {
    let apps = [];
    try { apps = (await (await fetch(BASE + '/apps.json', { cache: 'no-cache' })).json()).apps.filter(a => a.listed && a.id !== APP); } catch (e) { return; }
    if (!apps.length) return;
    const host = document.createElement('div'); host.setAttribute('data-sm-apps', ''); document.body.appendChild(host);
    const root = host.attachShadow({ mode: 'open' });
    const [v, h] = POS.split('-');
    const bg = DARK ? '#1d1b26' : '#fff', ink = DARK ? '#f2eee6' : '#121826', mut = DARK ? '#b3abc2' : '#566074', line = DARK ? '#3a3548' : '#dde1e8';
    root.innerHTML = `<style>
      :host{all:initial}
      .b{position:fixed;${v}:${OFF}px;${h}:16px;z-index:2147483000;display:flex;align-items:center;gap:7px;font:600 13px/1 system-ui,-apple-system,Segoe UI,sans-serif;
        color:${ink};background:${bg};border:1px solid ${line};border-radius:999px;padding:9px 13px 9px 10px;cursor:pointer;box-shadow:0 6px 20px rgba(0,0,0,.14)}
      .b:hover{transform:translateY(-1px)} .b:focus-visible,a:focus-visible,.x:focus-visible{outline:3px solid #5fb3a6;outline-offset:2px}
      .g{display:grid;grid-template-columns:6px 6px;gap:2px}.g i{width:6px;height:6px;border-radius:2px;background:#5fb3a6}.g i:nth-child(2),.g i:nth-child(3){background:${ink}}
      .p{position:fixed;${v}:${OFF + 46}px;${h}:16px;z-index:2147483001;width:min(330px,calc(100vw - 32px));max-height:min(480px,calc(100vh - ${OFF + 70}px));overflow:auto;
        background:${bg};color:${ink};border:1px solid ${line};border-radius:16px;box-shadow:0 18px 50px rgba(0,0,0,.22);font:14px/1.4 system-ui,-apple-system,Segoe UI,sans-serif;padding:8px}
      .p[hidden]{display:none}
      .hd{display:flex;justify-content:space-between;align-items:center;padding:8px 10px 6px;font-weight:700;font-size:13px;color:${mut}}
      .x{border:0;background:none;color:${mut};font-size:18px;cursor:pointer;line-height:1;padding:2px 6px;border-radius:6px}
      a{display:flex;gap:11px;align-items:center;padding:9px 10px;border-radius:11px;text-decoration:none;color:${ink}}
      a:hover{background:${DARK ? '#2a2636' : '#f1f3f6'}}
      img{width:38px;height:38px;border-radius:10px;object-fit:cover;flex:none}
      b{display:block;font-size:14.5px}small{display:block;color:${mut};font-size:12.5px;margin-top:1px}
      .all{justify-content:center;font-weight:600;border-top:1px solid ${line};border-radius:0 0 11px 11px;margin-top:4px}
    </style>
    <button class="b" type="button" aria-expanded="false" aria-haspopup="true"><span class="g" aria-hidden="true"><i></i><i></i><i></i><i></i></span>More apps</button>
    <div class="p" role="dialog" aria-label="Our other apps" hidden>
      <div class="hd"><span>Our other apps</span><button class="x" type="button" aria-label="Close">×</button></div>
      ${apps.map(a => `<a href="${esc(a.url)}?ref=${encodeURIComponent(APP || location.hostname)}"><img src="${esc(BASE + a.icon)}" alt="" loading="lazy"><span><b>${esc(a.name)}</b><small>${esc(a.tagline)}</small></span></a>`).join('')}
      <a class="all" href="${BASE}/?ref=${encodeURIComponent(APP || location.hostname)}">See all apps</a>
    </div>`;
    const btn = root.querySelector('.b'), panel = root.querySelector('.p');
    const set = open => { panel.hidden = !open; btn.setAttribute('aria-expanded', String(open)); if (open) panel.querySelector('a').focus(); };
    btn.onclick = () => set(panel.hidden); root.querySelector('.x').onclick = () => { set(false); btn.focus(); };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden) { set(false); btn.focus(); } });
    document.addEventListener('click', e => { if (!panel.hidden && !e.composedPath().includes(host)) set(false); });
    // Keep clear of the app's own buttons, tabs and text (bottom tab bars, sidebar links, chat boxes): move up until the spot is free
    const busy = el => { for (let n = el, d = 0; n && n !== document.body && d < 6; n = n.parentElement, d++) { if (/^(A|BUTTON|INPUT|TEXTAREA|SELECT|LABEL|IMG|SVG|VIDEO|CANVAS)$/i.test(n.tagName) || n.getAttribute('role') === 'button' || (n.onclick && n.offsetWidth * n.offsetHeight < 20000)) return true; // a big clickable area (a list or panel) is not a button
      if (d === 0 && [...n.childNodes].some(c => c.nodeType === 3 && c.textContent.trim())) return true; } return false; };
    const pinned = el => { for (let n = el; n && n !== document.body; n = n.parentElement) { const p = getComputedStyle(n).position; if (p === 'fixed' || p === 'sticky') return true; } return innerHeight >= document.documentElement.scrollHeight - 2; }; // only things that stay on screen (bars, sidebars, full-height apps)
    const clear = () => { const r = btn.getBoundingClientRect(), pts = [r.left - 4, r.left + 6, r.left + r.width / 2, r.right - 6, r.right + 4].flatMap(x => [r.top - 6, r.top + 6, r.top + r.height / 2, r.bottom - 6, r.bottom + 6].map(y => [x, y]));
      return pts.filter(([x, y]) => { const el = document.elementsFromPoint(x, y).find(e => e !== host && !host.contains(e)); return el && el !== document.body && el !== document.documentElement && pinned(el) && busy(el); }).length; };
    // try every height on the usual side, then the other side; take the first free spot, otherwise the one that covers least
    const other = h === 'left' ? 'right' : 'left'; let off = OFF, side = h;
    const place = () => { if (!panel.hidden) return; let best = null;
      for (const sd of [h, other]) { btn.style[sd === h ? other : h] = 'auto'; btn.style[sd] = '16px';
        for (let o = OFF; o < OFF + Math.min(420, innerHeight * 0.6); o += 8) { btn.style[v] = o + 'px'; const n = clear(); if (!best || n < best.n) best = { n, o, sd }; if (!n) break; } if (best.n === 0) break; }
      off = best.o; side = best.sd; btn.style[side === h ? other : h] = 'auto'; btn.style[side] = '16px'; btn.style[v] = off + 'px';
      panel.style[side === h ? other : h] = 'auto'; panel.style[side] = '16px'; panel.style[v] = (off + 46) + 'px'; };
    place(); addEventListener('resize', place); setInterval(place, 2000);
  };
  document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', start) : start();
})();
