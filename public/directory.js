// Renders the directory from apps.json. Only apps with "listed": true are shown; add ?preview to see all.
(async () => {
  const CATS = { all: 'All apps', create: 'Create', work: 'Work', learn: 'Learn', play: 'Play', community: 'Community' };
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const preview = new URLSearchParams(location.search).has('preview');
  const grid = document.getElementById('grid'), filters = document.getElementById('filters');
  let apps = [];
  try { apps = (await (await fetch('/apps.json', { cache: 'no-cache' })).json()).apps.filter(a => a.listed || preview); }
  catch (e) { grid.innerHTML = '<p class="loading">The list could not be loaded. Please refresh the page.</p>'; return; }
  const used = ['all', ...Object.keys(CATS).filter(c => c !== 'all' && apps.some(a => a.category === c))];
  let cat = 'all';
  const draw = () => {
    filters.innerHTML = used.length > 2 ? used.map(c => `<button type="button" data-c="${c}" aria-pressed="${c === cat}">${CATS[c]}</button>`).join('') : '';
    filters.querySelectorAll('button').forEach(b => b.onclick = () => { cat = b.dataset.c; draw(); });
    const list = apps.filter(a => cat === 'all' || a.category === cat);
    grid.innerHTML = list.length ? list.map(a => `
      <article class="card">
        <div class="head"><img src="${esc(a.icon)}" alt="" width="52" height="52" loading="lazy"><div><h2>${esc(a.name)}</h2><p class="tag">${esc(a.tagline)}</p></div></div>
        <ul>${(a.points || []).map(p => `<li>${esc(p)}</li>`).join('')}</ul>
        <div class="foot-row"><span class="price">${esc(a.price)}</span><a class="open" href="${esc(a.url)}?ref=directory">Open ${esc(a.name)}</a></div>
        ${preview && !a.listed ? '<span class="draft">Not listed yet</span>' : ''}
      </article>`).join('') : '<p class="loading">No apps here yet.</p>';
  };
  draw();
})();
