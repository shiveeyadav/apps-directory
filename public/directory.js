// Renders the directory from apps.json. Only apps with "listed": true are shown; add ?preview to see all.
(async () => {
  const CATS = { all: 'All', create: 'Create', work: 'Work', learn: 'Learn', play: 'Play', community: 'Community' };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const col = c => /^#[0-9a-f]{6}$/i.test(c || '') ? c : '#0e5c52';
  const preview = new URLSearchParams(location.search).has('preview');
  const grid = document.getElementById('grid'), filters = document.getElementById('filters'), shelf = document.getElementById('shelf'), count = document.getElementById('count');
  let apps = [];
  try { apps = (await (await fetch('/apps.json', { cache: 'no-cache' })).json()).apps.filter(a => a.listed || preview); }
  catch (e) { grid.innerHTML = '<p class="loading">The list could not be loaded. Please refresh the page.</p>'; return; }

  count.textContent = apps.length ? `${apps.length} app${apps.length > 1 ? 's' : ''}, one small team` : 'New apps coming soon';
  const kinds = apps.map(a => a.kind).filter(Boolean); if (kinds.length > 1) document.getElementById('sub').textContent = kinds.slice(0, -1).join(', ') + ' and ' + kinds[kinds.length - 1] + '. Pick one, try it, and come back for the next.';
  // the shelf of app icons in the hero
  if (apps.length >= 3) shelf.innerHTML = apps.slice(0, 9).map((a, i) => `<a class="tile" href="#${esc(a.id)}" tabindex="-1" style="--c:${col(a.color)};--i:${i}"><img src="${esc(a.icon)}" alt=""><span>${esc(a.name)}</span></a>`).join('');
  else shelf.hidden = true;

  const used = ['all', ...Object.keys(CATS).filter(c => c !== 'all' && apps.some(a => a.category === c))];
  let cat = 'all';
  const draw = () => {
    filters.innerHTML = used.length > 2 ? used.map(c => `<button type="button" data-c="${c}" aria-pressed="${c === cat}">${CATS[c]}${c === 'all' ? ` <small>${apps.length}</small>` : ''}</button>`).join('') : '';
    filters.querySelectorAll('button').forEach(b => b.onclick = () => { cat = b.dataset.c; draw(); });
    const list = apps.filter(a => cat === 'all' || a.category === cat);
    grid.innerHTML = list.length ? list.map(a => `
      <article class="card" id="${esc(a.id)}" style="--c:${col(a.color)}">
        <a class="band" href="${esc(a.url)}?ref=directory" tabindex="-1" aria-hidden="true">${a.shot ? `<span class="win"><i></i><i></i><i></i><img class="shot" src="${esc(a.shot)}" alt="" width="720" height="405" loading="lazy"></span>` : ''}<img class="ic" src="${esc(a.icon)}" alt="" width="64" height="64" loading="lazy"><span class="cat">${esc(CATS[a.category] || '')}</span>${preview && !a.listed ? '<span class="draft">Not listed yet</span>' : ''}</a>
        <div class="body">
          <h3>${esc(a.name)}</h3>
          <p class="tag">${esc(a.tagline)}</p>
          <ul>${(a.points || []).map(p => `<li>${esc(p)}</li>`).join('')}</ul>
          <div class="foot-row"><span class="price">${esc(a.price)}</span><a class="open" href="${esc(a.url)}?ref=directory">Open ${esc(a.name)}</a></div>
        </div>
      </article>`).join('') : `<div class="empty"><b>New apps are on their way.</b><p>We only list an app here once it's ready. Check back soon.</p></div>`;
  };
  draw();
})();
