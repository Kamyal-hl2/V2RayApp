// src/xrayProcess.js
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

const { buildXrayConfig } = require('./xrayConfigBuilder');

let currentProcess = null;
let currentServerId = null;
let lastError = null;
let connectedSince = null;
let busy = false;

function ensureConfigDir() {
	const dir = process.env.XRAY_CONFIG_DIR || './run';
	if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
	return dir;
}

function writeConfigFile(server) {
	const dir = ensureConfigDir();
	const configPath = path.join(dir, 'current-config.json');
	const config = buildXrayConfig(server, {
		socksPort: parseInt(process.env.XRAY_SOCKS_PORT, 10) || 1080,
		httpPort: parseInt(process.env.XRAY_HTTP_PORT, 10) || 1081
	});
	fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
	return configPath;
}

async function stop() {
	if (busy) return;
	const proc = currentProcess;
	if (!proc) return;
	currentProcess = null;
	currentServerId = null;
	connectedSince = null;
	return new Promise((resolve) => {
		let resolved = false;
		const done = () => {
			if (resolved) return;
			resolved = true;
			resolve();
		};
		proc.once('exit', done);
		try {
			proc.kill('SIGTERM');
		} catch (e) { /* уже мёртв */ }
		setTimeout(() => {
			try { proc.kill('SIGKILL'); } catch (e) { /* уже мёртв */ }
			done();
		}, 3000);
	});
}

async function start(server) {
	if (busy) throw new Error('already-busy');
	busy = true;
	try {
		await stop();
		lastError = null;

		const binPath = process.env.XRAY_BIN_PATH;
		if (!binPath || !fs.existsSync(binPath)) {
			lastError = `xray-core не найден по пути ${binPath}. Скачайте бинарник и укажите XRAY_BIN_PATH в .env`;
			throw new Error(lastError);
		}

		let configPath;
		try {
			configPath = writeConfigFile(server);
		} catch (e) {
			lastError = `unsupported-config:${e.message}`;
			throw e;
		}

		const proc = spawn(binPath, ['run', '-config', configPath], {
			stdio: ['ignore', 'pipe', 'pipe']
		});

		currentProcess = proc;
		currentServerId = server.id;
		connectedSince = new Date().toISOString();

		proc.stdout.on('data', (chunk) => {
			// eslint-disable-next-line no-console
			console.log(`[xray] ${chunk.toString().trim()}`);
		});
		proc.stderr.on('data', (chunk) => {
			// eslint-disable-next-line no-console
			console.error(`[xray] ${chunk.toString().trim()}`);
		});
		proc.on('exit', (code) => {
			if (currentProcess === proc) {
				currentProcess = null;
				currentServerId = null;
				connectedSince = null;
				if (code !== 0) {
					lastError = `xray-core завершился с кодом ${code} — проверьте конфиг сервера и логи`;
				}
			}
		});

		// Небольшая пауза, чтобы отловить мгновенный краш (битый конфиг, занятый порт).
		await new Promise((resolve) => setTimeout(resolve, 700));
		if (!currentProcess) {
			throw new Error(lastError || 'xray-core неожиданно завершился при старте');
		}

		return { serverId: currentServerId };
	} finally {
		busy = false;
	}
}

function getStatus() {
	return {
		connected: Boolean(currentProcess),
		serverId: currentServerId,
		since: connectedSince,
		error: currentProcess ? null : lastError
	};
}

module.exports = { start, stop, getStatus };
