// data/configLinkParser.js
//
// Разбор стандартных share-ссылок (те же, что генерируют панели вроде
// 3x-ui, Marzban и т.п.). Формат задокументирован сообществом Xray/V2Ray.
//
// Поддержано: vless://, trojan://, vmess:// (base64 JSON).
// Это ТОЛЬКО парсер конфигурации — сам туннель поднимается не здесь,
// а на удалённом узле (см. README.md, "Архитектура").

function parseQuery(rawQuery) {
	if (!rawQuery) return {};
	const out = {};
	rawQuery.split('&').forEach((pair) => {
		if (!pair) return;
		const idx = pair.indexOf('=');
		if (idx === -1) return;
		const key = decodeURIComponent(pair.slice(0, idx));
		const value = decodeURIComponent(pair.slice(idx + 1));
		out[key] = value;
	});
	return out;
}

function makeId() {
	// Простой uuid v4 без внешних зависимостей.
	return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
		const r = (Math.random() * 16) | 0;
		const v = c === 'x' ? r : (r & 0x3) | 0x8;
		return v.toString(16);
	});
}

function splitAuthority(rest) {
	// rest выглядит как "user@host:port/path?query#fragment"
	const hashIdx = rest.indexOf('#');
	const fragment = hashIdx !== -1 ? rest.slice(hashIdx + 1) : '';
	const withoutFragment = hashIdx !== -1 ? rest.slice(0, hashIdx) : rest;

	const queryIdx = withoutFragment.indexOf('?');
	const query = queryIdx !== -1 ? withoutFragment.slice(queryIdx + 1) : '';
	const withoutQuery = queryIdx !== -1 ? withoutFragment.slice(0, queryIdx) : withoutFragment;

	const atIdx = withoutQuery.lastIndexOf('@');
	const userInfo = atIdx !== -1 ? withoutQuery.slice(0, atIdx) : '';
	const hostPort = atIdx !== -1 ? withoutQuery.slice(atIdx + 1) : withoutQuery;

	let host = hostPort;
	let port;

	if (host.startsWith('[')) {
		const bracketEnd = host.indexOf(']');
		if (bracketEnd !== -1) {
			port = host.slice(bracketEnd + 2);
			host = host.slice(1, bracketEnd);
		}
	} else {
		const colonIdx = host.lastIndexOf(':');
		if (colonIdx !== -1) {
			port = host.slice(colonIdx + 1);
			host = host.slice(0, colonIdx);
		}
	}

	return {
		userInfo,
		host,
		port: port ? parseInt(port, 10) : undefined,
		query,
		fragment: fragment ? decodeURIComponent(fragment) : ''
	};
}

function parseVless(link) {
	try {
		const rest = link.slice('vless://'.length);
		const { userInfo, host, port, query, fragment } = splitAuthority(rest);
		if (!host || !port) return null;
		return {
			id: makeId(),
			name: fragment || 'VLESS server',
			protocol: 'VLESS',
			address: host,
			port,
			uuidOrPassword: userInfo,
			rawLink: link,
			extra: parseQuery(query)
		};
	} catch (e) {
		return null;
	}
}

function parseTrojan(link) {
	try {
		const rest = link.slice('trojan://'.length);
		const { userInfo, host, port, query, fragment } = splitAuthority(rest);
		if (!host || !port) return null;
		return {
			id: makeId(),
			name: fragment || 'Trojan server',
			protocol: 'TROJAN',
			address: host,
			port,
			uuidOrPassword: userInfo,
			rawLink: link,
			extra: parseQuery(query)
		};
	} catch (e) {
		return null;
	}
}

function parseVmess(link) {
	try {
		const payload = link.slice('vmess://'.length);
		const decoded = new TextDecoder().decode(
			Uint8Array.from(atob(payload), (c) => c.charCodeAt(0))
		);
		const json = JSON.parse(decoded);
		const known = ['ps', 'add', 'port', 'id', 'net', 'type', 'tls', 'path', 'host', 'sni', 'aid'];
		const extra = {};
		Object.keys(json).forEach((k) => {
			if (!known.includes(k) && json[k] !== undefined && json[k] !== null) {
				extra[k] = String(json[k]);
			}
		});
		return {
			id: makeId(),
			name: json.ps || 'VMess server',
			protocol: 'VMESS',
			address: json.add,
			port: parseInt(json.port, 10) || 443,
			uuidOrPassword: json.id || '',
			rawLink: link,
			extra: {
				net: json.net || '',
				type: json.type || '',
				tls: json.tls || '',
				path: json.path || '',
				host: json.host || '',
				sni: json.sni || '',
				aid: json.aid !== undefined ? String(json.aid) : '',
				...extra
			}
		};
	} catch (e) {
		return null;
	}
}

export function parseConfigLink(link) {
	const trimmed = (link || '').trim();
	if (trimmed.startsWith('vless://')) return parseVless(trimmed);
	if (trimmed.startsWith('trojan://')) return parseTrojan(trimmed);
	if (trimmed.startsWith('vmess://')) return parseVmess(trimmed);
	return null;
}

export default parseConfigLink;
