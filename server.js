// AAROGYAM server: serves the page and sends SMS through MSG91 (no dependencies, Node 18+)
const http = require('http'), fs = require('fs'), path = require('path');
try { for (const l of fs.readFileSync(path.join(__dirname, '.env'), 'utf8').split('\n')) {
  const m = l.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/); if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, ''); } } catch {}
const { MSG91_AUTHKEY, MSG91_TEMPLATE_ID, MSG91_SENDER, APP_USER, APP_PASS, PORT = 3000 } = process.env;
if (!APP_USER || !APP_PASS) { console.error('Set APP_USER and APP_PASS in .env so only your staff can use this page.'); process.exit(1); }
const smsReady = !!(MSG91_AUTHKEY && MSG91_TEMPLATE_ID);
if (!smsReady) console.warn('MSG91_AUTHKEY / MSG91_TEMPLATE_ID missing: page will work, automatic SMS is off.');

const sent = []; // simple limit: 30 SMS per minute
const limited = () => { const now = Date.now(); while (sent.length && now - sent[0] > 60000) sent.shift(); return sent.length >= 30; };
const cut = (v, n = 30) => String(v || '').replace(/[\r\n]+/g, ' ').trim().slice(0, n); // DLT variables are usually max 30 chars
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };

function authed(req) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Basic ')) return false;
  return Buffer.from(h.slice(6), 'base64').toString() === `${APP_USER}:${APP_PASS}`;
}
function phone91(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  if (d.length === 10) return '91' + d;
  if (d.length === 12 && d.startsWith('91')) return d;
  return null;
}
async function sendSms(b) {
  const mobiles = phone91(b.phone);
  if (!mobiles) throw Object.assign(new Error('Enter a valid 10-digit Indian mobile number.'), { code: 400 });
  const rec = { mobiles, VAR1: cut(b.name), VAR2: cut(b.id),
    VAR3: cut(b.doctor) || 'To be assigned', VAR4: cut(b.slot) || 'Will be informed' };
  const body = { template_id: MSG91_TEMPLATE_ID, short_url: '0', recipients: [rec] };
  if (MSG91_SENDER) body.sender = MSG91_SENDER;
  const r = await fetch('https://control.msg91.com/api/v5/flow/', {
    method: 'POST', headers: { authkey: MSG91_AUTHKEY, 'Content-Type': 'application/json', accept: 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.type === 'error') throw Object.assign(new Error('MSG91: ' + (j.message || r.status)), { code: 502 });
  return j;
}

http.createServer(async (req, res) => {
  if (!authed(req)) { res.writeHead(401, { 'WWW-Authenticate': 'Basic realm="AAROGYAM"' }); return res.end('Login required'); }
  const url = req.url.split('?')[0];
  if (req.method === 'GET' && url === '/api/health') return json(res, 200, { sms: smsReady });
  if (req.method === 'POST' && url === '/api/sms') {
    if (!smsReady) return json(res, 503, { error: 'SMS is not set up on the server.' });
    if (limited()) return json(res, 429, { error: 'Too many messages. Try again in a minute.' });
    let raw = ''; for await (const c of req) { raw += c; if (raw.length > 5000) return json(res, 413, { error: 'Too large' }); }
    try { sent.push(Date.now()); await sendSms(JSON.parse(raw || '{}')); return json(res, 200, { ok: true }); }
    catch (e) { console.error(e.message); return json(res, e.code || 500, { error: e.message }); }
  }
  if (req.method === 'GET' && (url === '/' || url === '/index.html')) {
    return fs.readFile(path.join(__dirname, 'public', 'index.html'), (e, d) => { res.writeHead(e ? 500 : 200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(e ? 'Error' : d); });
  }
  res.writeHead(404); res.end('Not found');
}).listen(PORT, () => console.log(`AAROGYAM running on http://localhost:${PORT}  (SMS ${smsReady ? 'ON' : 'OFF'})`));
