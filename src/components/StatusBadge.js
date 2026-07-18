import kind from '@enact/core/kind';
import $L from '@enact/i18n/$L';
import PropTypes from 'prop-types';

import css from '../App/App.module.less';

const STATUS_LABELS = {
	connected: $L('Connected'),
	connecting: $L('Connecting'),
	disconnected: $L('Disconnected'),
	error: $L('Control node unavailable')
};

const dotClass = (status) => (status === 'error' ? 'errorState' : status);

const StatusBadge = kind({
	name: 'StatusBadge',

	propTypes: {
		detail: PropTypes.string,
		status: PropTypes.oneOf(['connected', 'connecting', 'disconnected', 'error'])
	},

	defaultProps: {
		status: 'disconnected'
	},

	render: ({ detail, status, ...rest }) => (
		<div {...rest} className={css.statusLine}>
			<span className={`${css.dot} ${css[dotClass(status)]}`} />
			<span className={css.statusLabel}>{STATUS_LABELS[status]}</span>
			{detail ? <span className={css.statusDetail}>{detail}</span> : null}
		</div>
	)
});

export default StatusBadge;
export { StatusBadge };
