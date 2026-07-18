// data/serverStore.js
//
// Простое хранилище списка серверов в localStorage.
// webOS TV поддерживает стандартный Web Storage API в своём WebKit-рантайме,
// отдельного нативного хранилища (как DataStore/Room на Android) тут не нужно.

const STORAGE_KEY = 'v2rayapp.servers';
const ACTIVE_SERVER_KEY = 'v2rayapp.activeServerId';
const REMOTE_HOST_KEY = 'v2rayapp.controlHost';
const REMOTE_TOKEN_KEY = 'v2rayapp.controlToken';
const TUNNEL_MODE_KEY = 'v2rayapp.tunnelMode'; // 'local' | 'remote'

function readList() {
	try {
		const raw = window.localStorage.getItem(STORAGE_KEY);
		return raw ? JSON.parse(raw) : [];
	} catch (e) {
		// Битые данные в сторадже не должны ронять приложение.
		return [];
	}
}

function writeList(list) {
	window.localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

export function getServers() {
	return readList();
}

export function addServer(config, replace = false) {
	const list = readList();
	if (config.rawLink) {
		const existing = list.findIndex((s) => s.rawLink === config.rawLink);
		if (existing !== -1) {
			if (replace) {
				list[existing] = config;
				writeList(list);
			}
			return list;
		}
	}
	list.push(config);
	writeList(list);
	return list;
}

export function removeServer(id) {
	const list = readList().filter((s) => s.id !== id);
	writeList(list);
	return list;
}

export function getActiveServerId() {
	return window.localStorage.getItem(ACTIVE_SERVER_KEY) || null;
}

export function setActiveServerId(id) {
	if (id) {
		window.localStorage.setItem(ACTIVE_SERVER_KEY, id);
	} else {
		window.localStorage.removeItem(ACTIVE_SERVER_KEY);
	}
}

// Адрес узла управления (см. README) — например http://192.168.1.10:8787
export function getControlHost() {
	return window.localStorage.getItem(REMOTE_HOST_KEY) || '';
}

export function setControlHost(url) {
	window.localStorage.setItem(REMOTE_HOST_KEY, url);
}

// Bearer-токен для авторизации на узле управления (см. control-node/).
export function getControlToken() {
	return window.localStorage.getItem(REMOTE_TOKEN_KEY) || '';
}

export function setControlToken(token) {
	window.localStorage.setItem(REMOTE_TOKEN_KEY, token);
}

const AUTO_CONNECT_KEY = 'v2rayapp.autoConnect';

export function getAutoConnect() {
	return window.localStorage.getItem(AUTO_CONNECT_KEY) === 'true';
}

export function setAutoConnect(value) {
	window.localStorage.setItem(AUTO_CONNECT_KEY, value ? 'true' : 'false');
}

const LOCAL_HOST = 'http://127.0.0.1:18787';

export function getTunnelMode() {
	return window.localStorage.getItem(TUNNEL_MODE_KEY) || 'remote';
}

export function setTunnelMode(mode) {
	window.localStorage.setItem(TUNNEL_MODE_KEY, mode);
}

// Returns the effective control host based on tunnel mode
export function getEffectiveControlHost() {
	if (getTunnelMode() === 'local') {
		return LOCAL_HOST;
	}
	return getControlHost();
}
