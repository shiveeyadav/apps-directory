// Status monitor: an app that is up, one that goes down and comes back; alert e-mails through a fake Resend.
const http = require('http'), { spawn } = require('child_process'), fs = require('fs'), path = require('path');
let P = 0, F = 0; const ok = (c, m) => { c ? P++ : F++; console.log((c ? 'PASS ' : 'FAIL ') + m); };
const mails = []; let flaky = true;
http.createServer((q, r) => { let b = ''; q.on('data', d => b += d); q.on('end', () => { mails.push(JSON.parse(b)); r.end('{}'); }); }).listen(4871);
http.createServer((q, r) => { r.writeHead(200); r.end('fine'); }).listen(4872);
http.createServer((q, r) => { r.writeHead(flaky ? 503 : 200); r.end('x'); }).listen(4873);
const D = '/tmp/status-test'; fs.rmSync(D, { recursive: true, force: true });
const srv = spawn('node', [path.join(__dirname, '..', 'server.js')], { env: { ...process.env, PORT: 4870, DATA_DIR: D, RESEND_API_KEY: 'x', RESEND_API: 'http://localhost:4871/', ALERT_EMAIL: 'me@test.com', CHECK_EVERY_MS: 1500, MONITOR_VIA: 'off', MONITOR_INTERNAL: 'off', MONITOR_EXTRA: 'http://localhost:4872/,http://localhost:4873/' }, stdio: 'ignore' });
const get = async () => (await (await fetch('http://localhost:4870/status.json')).json()).apps;
(async () => { await new Promise(r => setTimeout(r, 34000));
  let a = await get(), up = a.find(x => x.url.includes('4872')), fl = a.find(x => x.url.includes('4873'));
  ok(up && up.up && up.day === 100, 'healthy app is up, 100%'); ok(fl && fl.down, 'failing app marked down');
  ok(mails.some(m => /down/.test(m.subject) && m.to[0] === 'me@test.com' && m.subject.includes('4873')), 'down alert e-mailed'); ok(mails.filter(m => /down/.test(m.subject) && m.subject.includes('4873')).length === 1, 'only one down e-mail, not one per check');
  flaky = false; await new Promise(r => setTimeout(r, 9000)); a = await get(); fl = a.find(x => x.url.includes('4873'));
  ok(fl && fl.up && !fl.down, 'back up'); ok(mails.some(m => /back up/.test(m.subject)), 'back-up e-mail');
  const html = await (await fetch('http://localhost:4870/status')).text(); ok(html.includes('All apps are up') || html.includes('id="list"'), 'status page served');
  ok(fs.existsSync(D + '/status.json'), 'history saved on disk');
  srv.kill(); console.log(`\n${P} passed, ${F} failed`); process.exit(F ? 1 : 0); })();
