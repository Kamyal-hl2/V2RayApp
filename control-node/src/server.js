// src/server.js
require('dotenv').config();
const express = require('express');
const auth = require('./auth');
const xray = require('./xrayProcess');
const { tcpPing } = require('./ping');
const { fetchSubscription } = require('./subscription');

const linkReceiver = require('./linkReceiver');

const app = express();
app.use(express.json());

// ---- QR-приём ссылок (публичные маршруты, без auth) ----

app.post('/receive-link', (req, res) => {
	const session = linkReceiver.createSession();
	const url = `http://${req.headers.host}/receive-link/${session.token}/page`;
	res.json({ token: session.token, url });
});

app.get('/receive-link/:token', (req, res) => {
	const session = linkReceiver.getSession(req.params.token);
	if (!session) return res.status(404).json({ error: 'session-not-found' });
	res.json({ link: session.link });
});

app.get('/receive-link/:token/page', (req, res) => {
	const session = linkReceiver.getSession(req.params.token);
	if (!session) return res.status(404).send('Link expired or invalid');
	res.type('html').send(`<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Send Link to V2RayApp</title>
<style>
* { margin: 0; padding: 0; box-sizing: border-box; }
body { font-family: -apple-system, sans-serif; background: #0d1117; color: #e6edf3;
  display: flex; justify-content: center; align-items: center; min-height: 100vh; }
.card { background: #161b22; border: 1px solid #30363d; padding: 32px; max-width: 480px; width: 90%; }
h1 { font-size: 22px; margin-bottom: 8px; }
p { color: #8b949e; font-size: 15px; margin-bottom: 20px; line-height: 1.5; }
input { width: 100%; padding: 12px; background: #0d1117; border: 1px solid #30363d;
  color: #e6edf3; font-size: 16px; margin-bottom: 16px; }
button { background: #4a9eff; color: #fff; border: none; padding: 12px 32px;
  font-size: 16px; cursor: pointer; width: 100%; }
button:hover { filter: brightness(1.15); }
#status { margin-top: 16px; font-size: 14px; color: #8b949e; }
</style></head>
<body>
<div class="card">
<h1>Send server to V2RayApp</h1>
<p>Paste your vless://, vmess:// or trojan:// share link below.</p>
<input type="text" id="linkInput" placeholder="vless://..." autofocus>
<button onclick="sendLink()">Send to TV</button>
<div id="status"></div>
</div>
<script>
async function sendLink() {
  const link = document.getElementById('linkInput').value.trim();
  if (!link) return;
  const btn = document.querySelector('button');
  btn.disabled = true; btn.textContent = 'Sending...';
  try {
    const r = await fetch('/receive-link/${session.token}', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ link })
    });
    const d = await r.json();
    document.getElementById('status').textContent = d.success ? '✓ Sent! You can close this page.' : 'Error: ' + (d.error || 'unknown');
  } catch (e) {
    document.getElementById('status').textContent = 'Connection error';
  }
}
<\/script>
</body></html>`);
});

app.post('/receive-link/:token', express.json(), (req, res) => {
	const { link } = req.body || {};
	if (!link) return res.status(400).json({ success: false, error: 'missing-link' });
	const ok = linkReceiver.submitLink(req.params.token, link);
	if (!ok) return res.status(404).json({ success: false, error: 'invalid-or-already-received' });
	res.json({ success: true });
});

app.use(auth);

app.get('/status', (req, res) => {
	res.json(xray.getStatus());
});

app.post('/connect', async (req, res) => {
	const server = req.body && req.body.server;
	if (!server || !server.address || !server.port || !server.protocol) {
		return res.status(400).json({ error: 'invalid-server-config' });
	}
	try {
		const result = await xray.start(server);
		return res.json({ connected: true, serverId: result.serverId });
	} catch (e) {
		return res.status(500).json({ connected: false, error: e.message });
	}
});

app.post('/disconnect', async (req, res) => {
	await xray.stop();
	res.json({ connected: false });
});

// POST /ping { address, port } -> { ok, latencyMs } | { ok: false, error }
// Используется TV-приложением, чтобы показать задержку до каждого сервера в списке.
app.post('/ping', async (req, res) => {
	const { address, port } = req.body || {};
	if (!address || !port) {
		return res.status(400).json({ ok: false, error: 'invalid-target' });
	}
	const result = await tcpPing(address, parseInt(port, 10));
	return res.json(result);
});

// GET /subscription?url=... -> { links: string[] }
// Скачивает subscription-ссылку на стороне узла (без CORS-ограничений браузера)
// и возвращает список сырых vless/vmess/trojan ссылок — парсит их уже TV-приложение.
app.get('/subscription', async (req, res) => {
	const url = req.query && req.query.url;
	if (!url) {
		return res.status(400).json({ error: 'missing-url' });
	}
	try {
		const links = await fetchSubscription(url);
		return res.json({ links });
	} catch (e) {
		return res.status(502).json({ error: e.message });
	}
});

const port = parseInt(process.env.PORT, 10) || 8787;
const host = process.env.HOST || '0.0.0.0';

app.listen(port, host, () => {
	// eslint-disable-next-line no-console
	console.log(`[control-node] слушает на ${host}:${port}`);
	if (!process.env.CONTROL_TOKEN || process.env.CONTROL_TOKEN === 'change-me-to-a-long-random-string') {
		// eslint-disable-next-line no-console
		console.warn('[control-node] ВНИМАНИЕ: CONTROL_TOKEN не задан. Не выставляйте этот порт в интернет.');
	}
});

process.on('SIGINT', async () => {
	await xray.stop();
	process.exit(0);
});
