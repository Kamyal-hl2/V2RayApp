// src/server.js
require('dotenv').config();
const express = require('express');
const auth = require('./auth');
const xray = require('./xrayProcess');
const { tcpPing } = require('./ping');
const { fetchSubscription } = require('./subscription');

const app = express();
app.use(express.json());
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
