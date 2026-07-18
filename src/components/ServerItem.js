import $L from '@enact/i18n/$L';
import PropTypes from 'prop-types';

import css from '../App/App.module.less';

const formatPing = (ping) => {
	if (!ping) return null;
	if (!ping.ok) return { text: $L('N/A'), className: css.pingBad };
	return { text: `${ping.latencyMs} ${$L('ms')}`, className: css.pingGood };
};

const ServerItem = ({ server, active, ping, onSelect, onRemove }) => {
	const pingLabel = formatPing(ping);

	return (
		<div
			className={`${css.serverItem} ${active ? css.serverItemActive : ''}`}
			onClick={() => onSelect(server.id)}
			role="button"
			tabIndex={0}
		>
			<div className={css.serverInfo}>
				<div className={css.serverNameText}>
					{server.name}
				</div>
				<div className={css.serverMeta}>
					{server.protocol.toLowerCase()} · {server.address}:{server.port}
				</div>
			</div>
			<div className={css.serverActions}>
				{pingLabel ? <div className={`${css.pingBadge} ${pingLabel.className}`}>{pingLabel.text}</div> : null}
				<div
					className={css.deleteBtn}
					onClick={(ev) => {
						ev.stopPropagation();
						onRemove(server.id);
					}}
					role="button"
					tabIndex={0}
				>
					{$L('Delete')}
				</div>
			</div>
		</div>
	);
};

ServerItem.propTypes = {
	active: PropTypes.bool,
	onRemove: PropTypes.func,
	onSelect: PropTypes.func,
	ping: PropTypes.shape({
		latencyMs: PropTypes.number,
		ok: PropTypes.bool
	}),
	server: PropTypes.shape({
		address: PropTypes.string,
		id: PropTypes.string,
		name: PropTypes.string,
		port: PropTypes.number,
		protocol: PropTypes.string
	}).isRequired
};

export default ServerItem;
export { ServerItem };
