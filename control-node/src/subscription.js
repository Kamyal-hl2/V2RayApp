// src/subscription.js
//
// TV-приложение не может напрямую fetch'ить произвольные subscription-URL
// из браузерной песочницы webOS (CORS почти всегда заблокирует запрос к
// стороннему хосту без нужных заголовков). Поэтому подписка скачивается
// здесь, на узле управления, где это обычный серверный HTTP-запрос без CORS.

async function fetchSubscription(url) {
	const res = await fetch(url, {
		headers: { 'User-Agent': 'v2rayA/1.0' },
		signal: AbortSignal.timeout(8000)
	});
	if (!res.ok) {
		throw new Error(`subscription-http-${res.status}`);
	}
	const raw = await res.text();

	// Подписки обычно отдают base64 всего блока со списком ссылок,
	// но некоторые панели отдают ссылки построчно в открытом виде — поддержим оба варианта.
	let decoded = raw.trim();
	try {
		const maybeDecoded = Buffer.from(raw, 'base64').toString('utf-8');
		if (/^(vless|vmess|trojan):\/\//m.test(maybeDecoded)) {
			decoded = maybeDecoded;
		}
	} catch (e) {
		// не base64 — используем как есть
	}

	return decoded
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter((line) => /^(vless|vmess|trojan):\/\//.test(line));
}

module.exports = { fetchSubscription };
