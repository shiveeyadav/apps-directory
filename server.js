// Saint Michael Apps: the directory of our apps, plus the "More apps" menu (launcher.js) that every app loads.
// Zero dependencies. The list of apps lives in public/apps.json ("listed": true shows an app).
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const PORT = +process.env.PORT || 3000, PUB = path.join(__dirname, 'public');
const MIME = { '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
// ---------- status: every app is checked every 5 minutes; an e-mail goes out when one is down (twice in a row) and when it is back ----------
const DATA_DIR = process.env.DATA_DIR || '', SF = DATA_DIR && path.join(DATA_DIR, 'status.json'), RESEND = process.env.RESEND_API_KEY || '', ALERT = (process.env.ALERT_EMAIL || '').split(',').map(s => s.trim()).filter(Boolean);
const MAIL_FROM = process.env.MAIL_FROM || 'Saint Michael Status <onboarding@resend.dev>', EVERY = +process.env.CHECK_EVERY_MS || 5 * 60e3, KEEP = 7 * 288;
let ST = {}; try { if (SF) ST = JSON.parse(fs.readFileSync(SF, 'utf8')); } catch (_) {}
const saveST = () => { if (SF) try { fs.mkdirSync(DATA_DIR, { recursive: true }); fs.writeFileSync(SF + '.tmp', JSON.stringify(ST)); fs.renameSync(SF + '.tmp', SF); } catch (e) { console.error('status save', e.message); } };
const targets = () => { let apps = []; try { apps = JSON.parse(fs.readFileSync(path.join(PUB, 'apps.json'), 'utf8')).apps; } catch (_) {}
  const list = apps.map(a => ({ id: a.id, name: a.name, url: a.url, listed: !!a.listed }));
  for (const u of (process.env.MONITOR_EXTRA || '').split(',').map(s => s.trim()).filter(Boolean)) { try { const h = new URL(u).host; list.push({ id: h, name: h, url: u, listed: false }); } catch (_) {} } return list; };
async function mail(subject, text) { if (!RESEND || !ALERT.length) return; try { await fetch(process.env.RESEND_API || 'https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + RESEND, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: MAIL_FROM, to: ALERT, subject, text }), signal: AbortSignal.timeout(15000) }); } catch (e) { console.error('alert mail', e.message); } }
// Inside a container on the same server, an app's own public address can time out (no "hairpin" route). Then the check goes
// to the server's gateway (or MONITOR_VIA) with the right host name, over HTTPS with the real certificate check.
const https = require('https');
function gateway() { if (process.env.MONITOR_VIA) return process.env.MONITOR_VIA === 'off' ? '' : process.env.MONITOR_VIA; try { const l = fs.readFileSync('/proc/net/route', 'utf8').split('\n').map(x => x.trim().split(/\s+/)).find(c => c[1] === '00000000'); if (l) { const h = l[2]; return [6, 4, 2, 0].map(i => parseInt(h.slice(i, i + 2), 16)).join('.'); } } catch (_) {} return ''; }
const GW = gateway();
function probeVia(url, t0) { return new Promise(ok => { const u = new URL(url); const q = https.request({ host: GW, port: 443, path: u.pathname + u.search, method: 'GET', servername: u.hostname, headers: { Host: u.host, 'User-Agent': 'SaintMichaelStatus/1.0' }, timeout: 15000 }, r => { r.resume(); ok({ ok: r.statusCode < 500, code: r.statusCode, ms: Date.now() - t0, via: 'gateway' }); });
  q.on('timeout', () => q.destroy(new Error('timeout'))); q.on('error', e => ok({ ok: false, code: 0, ms: Date.now() - t0, err: String(e.code || e.message).slice(0, 40) })); q.end(); }); }
// On Shipvolta every app runs as container sv-app-<name> on the same Docker network, so it can also be asked directly.
const INTERNAL = process.env.MONITOR_INTERNAL || 'http://sv-app-{id}:3000';
async function get(url, host) { const t0 = Date.now(); try { const r = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(8000), headers: { 'User-Agent': 'SaintMichaelStatus/1.0', ...(host ? { 'X-Forwarded-Host': host } : {}) } }); return { ok: r.status < 500, code: r.status, ms: Date.now() - t0 }; } catch (e) { return { ok: false, code: 0, ms: Date.now() - t0, err: String(e.cause && e.cause.code || e.name || e.message).slice(0, 40) }; } }
async function probe(url, id) { let r = await get(url); if (r.ok || r.code) return r;
  const u = new URL(url), m = u.hostname.match(/^([a-z0-9-]+)\.shipvolta\.com$/), name = m ? m[1] : null;
  if (name && name !== 'www' && INTERNAL !== 'off') { const r2 = await get(INTERNAL.replace('{id}', name) + u.pathname, u.host); if (r2.ok || r2.code) return { ...r2, via: 'internal' }; }
  if (GW) { const r3 = await probeVia(url, Date.now()); if (r3.ok || r3.code) return r3; }
  return r; }
async function checkAll() { const now = Date.now(), T = targets();
  const R = await Promise.all(T.map(async t => { let r = await probe(t.url); if (!r.ok) { await new Promise(x => setTimeout(x, 5000)); r = await probe(t.url); } return r; })); // one quick retry so a single blip is not an outage
  // every app failing with no HTTP answer at all means this monitor is cut off, not that every app is down: don't alert
  if (T.length > 2 && R.every(r => !r.ok && !r.code)) { console.error('status: no app answered at all, skipping this round (monitor network?)'); checkAll.blind = now; return; }
  checkAll.blind = 0;
  T.forEach((t, i) => { const r = R[i];
    const s = ST[t.id] = ST[t.id] || { h: [], down: false, fails: 0 }; s.name = t.name; s.url = t.url; s.listed = t.listed; s.last = { at: now, ...r };
    s.h.push(r.ok ? Math.min(r.ms, 65000) : -1); if (s.h.length > KEEP) s.h.splice(0, s.h.length - KEEP);
    if (r.ok) { if (s.down) { s.down = false; mail(`✅ ${t.name} is back up`, `${t.name} (${t.url}) answers again, ${r.ms} ms. It was down for about ${Math.round((now - s.since) / 60000)} minutes.`); } s.fails = 0; }
    else { s.fails++; if (s.fails === 2 && !s.down) { s.down = true; s.since = now - EVERY; mail(`🔴 ${t.name} is down`, `${t.name} (${t.url}) did not answer properly twice in a row.\nLast result: ${r.code ? 'HTTP ' + r.code : r.err || 'no answer'}.\n\nCheck it on Shipvolta: https://shipvolta.com/dashboard`); } } });
  const ids = new Set(T.map(t => t.id)); for (const k of Object.keys(ST)) if (!ids.has(k)) delete ST[k]; saveST(); }
if (process.env.MONITOR !== '0') { setTimeout(() => checkAll().catch(e => console.error('status', e.message)), 20e3); setInterval(() => checkAll().catch(e => console.error('status', e.message)), EVERY); }
const pct = (h, n) => { const x = h.slice(-n); return x.length ? x.filter(v => v >= 0).length / x.length * 100 : null; };
const statusJson = () => Object.entries(ST).map(([id, s]) => ({ id, name: s.name, url: s.url, listed: s.listed, up: !s.down && !!(s.last && s.last.ok), down: s.down, last: s.last, day: pct(s.h, 288), week: pct(s.h, KEEP), recent: s.h.slice(-48) })).sort((a, b) => (b.listed - a.listed) || a.name.localeCompare(b.name));

http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/health') { res.writeHead(200); return res.end('ok'); }
  if (p === '/status.json') { res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache', 'Access-Control-Allow-Origin': '*' }); return res.end(JSON.stringify({ checkedEvery: EVERY, paused: !!checkAll.blind, pausedSince: checkAll.blind || 0, apps: statusJson() })); }
  if (p === '/status') p = '/status.html';
  if (p === '/' || !path.extname(p)) p = '/index.html';
  const f = path.join(PUB, path.normalize(p).replace(/^(\.\.[/\\])+/, ''));
  if (!f.startsWith(PUB) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
  const ext = path.extname(f), shared = ext === '.json' || p === '/launcher.js';
  const head = { 'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': ['.html', '.js', '.css', '.json'].includes(ext) ? 'no-cache' : 'public, max-age=86400',
    ...(shared || p.startsWith('/icons/') ? { 'Access-Control-Allow-Origin': '*' } : {}),
    'X-Content-Type-Options': 'nosniff' };
  let body = fs.readFileSync(f);
  if (/gzip/.test(req.headers['accept-encoding'] || '') && /text|json|svg|javascript/.test(head['Content-Type'])) { body = zlib.gzipSync(body); head['Content-Encoding'] = 'gzip'; }
  res.writeHead(200, head); res.end(req.method === 'HEAD' ? undefined : body);
}).listen(PORT, () => console.log('Saint Michael Apps on :' + PORT));
