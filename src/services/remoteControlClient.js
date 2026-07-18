// services/remoteControlClient.js
//
// TV-приложение НЕ поднимает туннель само (webOS не даёт стороннему
// приложению доступа к системному сетевому стеку/TUN). Реальный движок
// xray-core крутится на внешнем узле — роутере, mini-PC или VPS в локальной
// сети (см. control-node/). Это приложение — пульт: по HTTP просит этот узел
// подключиться к выбранному серверу/отключиться/отдать статус.

const DEFAULT_TIMEOUT_MS = 6000;

function withTimeout(promise, ms) {
	let timeoutId;
	const timeout = new Promise((_, reject) => {
		timeoutId = setTimeout(() => reject(new Error('timeout')), ms);
	});
	return Promise.race([promise, timeout]).finally(() => clearTimeout(timeoutId));
}

async function request(host, token, path, options = {}) {
	if (!host) {
		throw new Error('control-host-not-set');
	}
	const url = host.replace(/\/$/, '') + path;
	const headers = { 'Content-Type': 'application/json' };
	if (token) headers.Authorization = `Bearer ${token}`;

	const res = await withTimeout(
		fetch(url, { headers, ...options }),
		DEFAULT_TIMEOUT_MS
	);
	if (!res.ok) {
		let body;
		try { body = await res.json(); } catch (e) { /* ignore parse errors */ }
		const msg = (body && body.error) || `http-${res.status}`;
		if (res.status === 401) throw new Error('unauthorized');
		throw new Error(msg);
	}
	return res.json();
}

// GET /status -> { connected: boolean, serverId: string|null, since: string|null, error: string|null }
export function getStatus(host, token) {
	return request(host, token, '/status');
}

// POST /connect { server: ServerConfig } -> { connected: true, serverId }
export function connect(host, token, serverConfig) {
	return request(host, token, '/connect', {
		method: 'POST',
		body: JSON.stringify({ server: serverConfig })
	});
}

// POST /disconnect -> { connected: false }
export function disconnect(host, token) {
	return request(host, token, '/disconnect', { method: 'POST' });
}

// POST /ping { address, port } -> { ok: boolean, latencyMs?: number, error?: string }
export function pingServer(host, token, address, port) {
	return request(host, token, '/ping', {
		method: 'POST',
		body: JSON.stringify({ address, port })
	});
}

// GET /subscription?url=... -> { links: string[] }
export function fetchSubscriptionLinks(host, token, subscriptionUrl) {
	return request(host, token, `/subscription?url=${encodeURIComponent(subscriptionUrl)}`);
}

// QR-приём ссылок (публичные маршруты — без токена)
async function publicRequest(host, path, options = {}) {
	if (!host) throw new Error('control-host-not-set');
	const url = host.replace(/\/$/, '') + path;
	const res = await withTimeout(fetch(url, { headers: { 'Content-Type': 'application/json' }, ...options }), DEFAULT_TIMEOUT_MS);
	if (!res.ok) {
		let body;
		try { body = await res.json(); } catch (e) { /* ignore */ }
		throw new Error((body && body.error) || `http-${res.status}`);
	}
	return res.json();
}

// POST /receive-link -> { token, url }
export function createReceiveSession(host) {
	return publicRequest(host, '/receive-link', { method: 'POST' });
}

// GET /receive-link/:token -> { link: string|null }
export function pollReceiveLink(host, token) {
	return publicRequest(host, `/receive-link/${token}`);
}

export default { getStatus, connect, disconnect, pingServer, fetchSubscriptionLinks, createReceiveSession, pollReceiveLink };
