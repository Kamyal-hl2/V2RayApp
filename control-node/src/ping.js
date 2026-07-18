// src/ping.js
//
// Простой TCP-пинг: замеряет время установления соединения до сервера.
// Не показывает "настоящий" RTT протокола (это не ICMP и не сам xray-handshake),
// но для сравнения серверов между собой — вполне достаточно, этим же приёмом
// пользуются многие GUI-клиенты (v2rayN и т.п.) для внутреннего "ping".

const net = require('net');

function tcpPing(address, port, timeoutMs = 3000) {
	return new Promise((resolve) => {
		const start = Date.now();
		const socket = new net.Socket();
		let done = false;

		const finish = (result) => {
			if (done) return;
			done = true;
			socket.destroy();
			resolve(result);
		};

		socket.setTimeout(timeoutMs);
		socket.once('connect', () => finish({ ok: true, latencyMs: Date.now() - start }));
		socket.once('timeout', () => finish({ ok: false, error: 'timeout' }));
		socket.once('error', (e) => finish({ ok: false, error: e.code || e.message }));

		socket.connect(port, address);
	});
}

module.exports = { tcpPing };
