import { useState, useEffect, useCallback, useRef } from 'react';
import { I18nContextDecorator } from '@enact/i18n/I18nDecorator';
import Panels from '@enact/sandstone/Panels';
import ThemeDecorator from '@enact/sandstone/ThemeDecorator';
import $L from '@enact/i18n/$L';

import MainPanel from '../views/MainPanel';
import AddServerPanel from '../views/AddServerPanel';
import SettingsPanel from '../views/SettingsPanel';
import * as serverStore from '../data/serverStore';
import { parseConfigLink } from '../data/configLinkParser';
import remoteControlClient from '../services/remoteControlClient';
import css from './App.module.less';

const PANEL = { MAIN: 0, ADD_SERVER: 1, SETTINGS: 2 };
const POLL_INTERVAL_MS = 5000;

const LOCAL_HOST = 'http://127.0.0.1:18787';

const App = (props) => {
	const { updateLocale, ...rest } = props;
	const [index, setIndex] = useState(PANEL.MAIN);
	const [servers, setServers] = useState(() => serverStore.getServers());
	const [activeServerId, setActiveServerIdState] = useState(() => serverStore.getActiveServerId());
	const [controlHost, setControlHostState] = useState(() => serverStore.getEffectiveControlHost());
	const [controlToken, setControlTokenState] = useState(() => serverStore.getControlToken());
	const [autoConnect, setAutoConnectState] = useState(() => serverStore.getAutoConnect());
	const [tunnelMode, setTunnelModeState] = useState(() => serverStore.getTunnelMode());
	const [status, setStatus] = useState('disconnected');
	const [statusDetail, setStatusDetail] = useState($L('Control node not configured'));
	const [pings, setPings] = useState({});

	const pollRef = useRef(null);
	const didAutoConnect = useRef(false);

	const connectToServer = useCallback(async (target) => {
		setStatus('connecting');
		try {
			await remoteControlClient.connect(controlHost, controlToken, target);
			serverStore.setActiveServerId(target.id);
			setActiveServerIdState(target.id);
			setStatus('connected');
		} catch (e) {
			setStatus('error');
			setStatusDetail(e.message);
		}
	}, [controlHost, controlToken]);

	const refreshStatus = useCallback(async () => {
		if (!controlHost) {
			setStatus('disconnected');
			setStatusDetail($L('Configure the node in settings'));
			return;
		}
		try {
			const res = await remoteControlClient.getStatus(controlHost, controlToken);
			if (res.connected) {
				setStatus('connected');
				setActiveServerIdState(res.serverId || null);
				serverStore.setActiveServerId(res.serverId || null);
			} else {
				setStatus((prev) => (prev === 'connecting' ? prev : 'disconnected'));

				if (!didAutoConnect.current && autoConnect) {
					didAutoConnect.current = true;
					const last = serverStore.getServers().find((s) => s.id === serverStore.getActiveServerId());
					if (last) {
						connectToServer(last);
						return;
					}
				}
			}
			setStatusDetail(res.error || '');
		} catch (e) {
			setStatus('error');
			setStatusDetail(e.message);
		}
	}, [controlHost, controlToken, autoConnect, connectToServer]);

	useEffect(() => {
		refreshStatus();
		pollRef.current = setInterval(refreshStatus, POLL_INTERVAL_MS);
		return () => clearInterval(pollRef.current);
	}, [refreshStatus]);

	const handleToggleConnection = useCallback(async () => {
		if (status === 'connecting') return;
		if (!controlHost) {
			setIndex(PANEL.SETTINGS);
			return;
		}
		if (status === 'connected') {
			setStatus('connecting');
			try {
				await remoteControlClient.disconnect(controlHost, controlToken);
				setActiveServerIdState(null);
				serverStore.setActiveServerId(null);
				setStatus('disconnected');
			} catch (e) {
				setStatus('error');
				setStatusDetail(e.message);
			}
			return;
		}

		const target = servers.find((s) => s.id === activeServerId) || servers[0];
		if (!target) {
			setIndex(PANEL.ADD_SERVER);
			return;
		}
		connectToServer(target);
	}, [controlHost, controlToken, status, servers, activeServerId, connectToServer]);

	const handleSelectServer = useCallback((id) => {
		setActiveServerIdState(id);
		serverStore.setActiveServerId(id);
	}, []);

	const handleRemoveServer = useCallback((id) => {
		const updated = serverStore.removeServer(id);
		setServers(updated);
		if (activeServerId === id) {
			setActiveServerIdState(null);
			serverStore.setActiveServerId(null);
		}
	}, [activeServerId]);

	const handleSaveServer = useCallback((config) => {
		const updated = serverStore.addServer(config);
		setServers(updated);
		setIndex(PANEL.MAIN);
	}, []);

	const handleImportSubscription = useCallback(async (subUrl) => {
		if (!controlHost) {
			throw new Error($L('first configure the control node in settings'));
		}
		const { links } = await remoteControlClient.fetchSubscriptionLinks(controlHost, controlToken, subUrl);
		let added = 0;
		links.forEach((link) => {
			const parsed = parseConfigLink(link);
			if (parsed) {
				serverStore.addServer(parsed);
				added += 1;
			}
		});
		setServers(serverStore.getServers());
		return added;
	}, [controlHost, controlToken]);

	const handlePingAll = useCallback(async () => {
		if (!controlHost) return;
		servers.forEach(async (server) => {
			try {
				const result = await remoteControlClient.pingServer(controlHost, controlToken, server.address, server.port);
				setPings((prev) => ({ ...prev, [server.id]: result }));
			} catch (e) {
				setPings((prev) => ({ ...prev, [server.id]: { ok: false, error: e.message } }));
			}
		});
	}, [controlHost, controlToken, servers]);

	const handleSaveSettings = useCallback((mode, host, token, autoConnectValue) => {
		serverStore.setTunnelMode(mode);
		serverStore.setControlHost(host);
		serverStore.setControlToken(token);
		serverStore.setAutoConnect(autoConnectValue);
		setTunnelModeState(mode);
		setControlHostState(host || (mode === 'local' ? LOCAL_HOST : ''));
		setControlTokenState(token);
		setAutoConnectState(autoConnectValue);
		setIndex(PANEL.MAIN);
	}, []);

	return (
		<div {...rest} className={css.app}>
			<Panels className={css.panel} index={index} onBack={() => setIndex(PANEL.MAIN)}>
				<MainPanel
					servers={servers}
					activeServerId={activeServerId}
					status={status}
					statusDetail={statusDetail}
					pings={pings}
					tunnelMode={tunnelMode}
					onToggleConnection={handleToggleConnection}
					onSelectServer={handleSelectServer}
					onRemoveServer={handleRemoveServer}
					onAddServer={() => setIndex(PANEL.ADD_SERVER)}
					onOpenSettings={() => setIndex(PANEL.SETTINGS)}
					onPingAll={handlePingAll}
				/>
				<AddServerPanel
					controlHost={controlHost}
					onSave={handleSaveServer}
					onImportSubscription={handleImportSubscription}
					onCancel={() => setIndex(PANEL.MAIN)}
				/>
				<SettingsPanel
					initialHost={controlHost}
					initialToken={controlToken}
					initialAutoConnect={autoConnect}
					initialTunnelMode={tunnelMode}
					onSave={handleSaveSettings}
					onCancel={() => setIndex(PANEL.MAIN)}
					updateLocale={updateLocale}
				/>
			</Panels>
		</div>
	);
};

const DecoratedApp = I18nContextDecorator(
	{ updateLocaleProp: 'updateLocale' },
	App
);

export default ThemeDecorator(DecoratedApp);
export { App };
