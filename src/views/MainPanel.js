import $L from '@enact/i18n/$L';
import Panel from '@enact/sandstone/Panels/Panel';
import PropTypes from 'prop-types';

import ServerItem from '../components/ServerItem';
import css from '../App/App.module.less';

const TOGGLE_LABEL = {
	connected: $L('Disconnect'),
	connecting: $L('Connecting'),
	disconnected: $L('Connect'),
	error: $L('Retry')
};

const MainPanel = ({
	servers,
	activeServerId,
	status,
	statusDetail,
	pings,
	tunnelMode,
	onToggleConnection,
	onSelectServer,
	onRemoveServer,
	onAddServer,
	onOpenSettings,
	onPingAll,
	...rest
}) => {
	const activeServer = servers.find((s) => s.id === activeServerId);
	const btnClass = `${css.connectBtn} ${status === 'connected' ? css.connected : ''} ${status === 'connecting' ? css.connecting : ''} ${status === 'error' ? css.errorState : ''}`;
	const statusTextClass = `${css.statusText} ${status === 'connected' ? css.statusTextConnected : ''} ${status === 'error' ? css.statusTextError : ''}`;

	return (
		<Panel {...rest}>
			<div className={css.headerArea}>
				<div className={css.appTitle}>V2RayApp</div>
				<div className={css.toolbar}>
					<div className={css.modeBadge}>
						{tunnelMode === 'local' ? $L('LOCAL') : $L('REMOTE')}
					</div>
					<div className={css.settingsBtn} onClick={onOpenSettings} role="button" tabIndex={0}>
						{$L('Settings')}
					</div>
				</div>
			</div>

			<div className={css.connectCard}>
				<div className={css.connectHeader}>
					<div>
						<div className={css.serverLabel}>{$L('Server')}</div>
						<div className={css.serverName}>
							{activeServer ? activeServer.name : $L('No server selected')}
						</div>
					</div>
				</div>
				<div className={css.actionRow}>
					<div
						className={btnClass}
						onClick={onToggleConnection}
						role="button"
						tabIndex={0}
					>
						{TOGGLE_LABEL[status]}
					</div>
					<div className={statusTextClass}>
						{status === 'connected' && activeServer
							? `${activeServer.address}:${activeServer.port}`
							: statusDetail}
					</div>
				</div>
			</div>

			<div className={css.serverSection}>
				<div className={css.sectionHeader}>
					<div className={css.sectionLabel}>{$L('Servers')}</div>
					<div className={css.toolbar}>
						{servers.length > 0 ? (
							<div className={css.toolBtn} onClick={onPingAll} role="button" tabIndex={0}>
								{$L('Ping All')}
							</div>
						) : null}
						<div className={css.toolBtn} onClick={onAddServer} role="button" tabIndex={0}>
							{$L('Add Server')}
						</div>
					</div>
				</div>

				{servers.length === 0 ? (
					<div className={css.emptyState}>
						{$L('Server list is empty. Add a server via vless:// / vmess:// / trojan:// link or import a subscription.')}
					</div>
				) : (
					servers.map((server) => (
						<ServerItem
							key={server.id}
							server={server}
							active={server.id === activeServerId}
							ping={pings[server.id]}
							onSelect={onSelectServer}
							onRemove={onRemoveServer}
						/>
					))
				)}
			</div>
		</Panel>
	);
};

MainPanel.propTypes = {
	activeServerId: PropTypes.string,
	onAddServer: PropTypes.func,
	onOpenSettings: PropTypes.func,
	onPingAll: PropTypes.func,
	onRemoveServer: PropTypes.func,
	onSelectServer: PropTypes.func,
	onToggleConnection: PropTypes.func,
	pings: PropTypes.object,
	servers: PropTypes.array,
	status: PropTypes.oneOf(['connected', 'connecting', 'disconnected', 'error']),
	statusDetail: PropTypes.string,
	tunnelMode: PropTypes.string
};

MainPanel.defaultProps = {
	pings: {},
	servers: [],
	status: 'disconnected',
	tunnelMode: 'remote'
};

export default MainPanel;
export { MainPanel };
