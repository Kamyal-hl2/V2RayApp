// src/xrayConfigBuilder.js
//
// Собирает стандартный client-конфиг xray-core (формат задокументирован
// на xtls/xray-core: https://xtls.github.io/config/). Здесь ничего
// специфического/скрытого — те же поля, что использует любой обычный
// клиент (v2rayN, v2rayNG, nekoray и т.п.).

function buildStreamSettings(extra = {}) {
	const network = extra.net || extra.type || 'tcp';
	const security = extra.security || (extra.tls === 'tls' || extra.tls === '1' ? 'tls' : 'none');

	const streamSettings = { network, security };

	if (security === 'tls') {
		streamSettings.tlsSettings = {
			serverName: extra.sni || extra.host || undefined,
			allowInsecure: false
		};
		if (extra.fp) streamSettings.tlsSettings.fingerprint = extra.fp;
	}

	if (security === 'reality') {
		streamSettings.realitySettings = {
			serverName: extra.sni,
			publicKey: extra.pbk,
			shortId: extra.sid || '',
			fingerprint: extra.fp || 'chrome'
		};
	}

	if (network === 'ws') {
		streamSettings.wsSettings = {
			path: extra.path || '/',
			headers: extra.host ? { Host: extra.host } : {}
		};
	}

	if (network === 'grpc') {
		streamSettings.grpcSettings = {
			serviceName: extra.serviceName || extra.path || ''
		};
	}

	return streamSettings;
}

function buildVlessOutbound(server) {
	return {
		protocol: 'vless',
		settings: {
			vnext: [
				{
					address: server.address,
					port: server.port,
					users: [
						{
							id: server.uuidOrPassword,
							encryption: 'none',
							flow: server.extra?.flow || undefined
						}
					]
				}
			]
		},
		streamSettings: buildStreamSettings(server.extra)
	};
}

function buildTrojanOutbound(server) {
	return {
		protocol: 'trojan',
		settings: {
			servers: [
				{
					address: server.address,
					port: server.port,
					password: server.uuidOrPassword
				}
			]
		},
		streamSettings: buildStreamSettings({ security: 'tls', ...server.extra })
	};
}

function buildVmessOutbound(server) {
	return {
		protocol: 'vmess',
		settings: {
			vnext: [
				{
					address: server.address,
					port: server.port,
					users: [
						{
							id: server.uuidOrPassword,
							alterId: parseInt(server.extra?.aid, 10) || 0,
							security: 'auto'
						}
					]
				}
			]
		},
		streamSettings: buildStreamSettings(server.extra)
	};
}

function buildOutbound(server) {
	switch (server.protocol) {
		case 'VLESS':
			return buildVlessOutbound(server);
		case 'TROJAN':
			return buildTrojanOutbound(server);
		case 'VMESS':
			return buildVmessOutbound(server);
		default:
			throw new Error(`unsupported-protocol:${server.protocol}`);
	}
}

function buildXrayConfig(server, { socksPort, httpPort }) {
	return {
		log: { loglevel: 'warning' },
		inbounds: [
			{
				tag: 'socks-in',
				port: socksPort,
				listen: '0.0.0.0',
				protocol: 'socks',
				settings: { udp: true, auth: 'noauth' }
			},
			{
				tag: 'http-in',
				port: httpPort,
				listen: '0.0.0.0',
				protocol: 'http'
			}
		],
		outbounds: [
			{ ...buildOutbound(server), tag: 'proxy' },
			{ protocol: 'freedom', tag: 'direct' },
			{ protocol: 'blackhole', tag: 'block' }
		]
	};
}

module.exports = { buildXrayConfig };
