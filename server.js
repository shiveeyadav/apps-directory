// Saint Michael Apps: the directory of our apps, plus the "More apps" menu (launcher.js) that every app loads.
// Zero dependencies. The list of apps lives in public/apps.json ("listed": true shows an app).
const http = require('http'), fs = require('fs'), path = require('path'), zlib = require('zlib');
const PORT = +process.env.PORT || 3000, PUB = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
http.createServer((req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (p === '/health') { res.writeHead(200); return res.end('ok'); }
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
