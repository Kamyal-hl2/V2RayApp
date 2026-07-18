import { useState } from 'react';
import $L from '@enact/i18n/$L';
import Header from '@enact/sandstone/Panels/Header';
import Panel from '@enact/sandstone/Panels/Panel';
import Button from '@enact/sandstone/Button';
import Input from '@enact/sandstone/Input';
import BodyText from '@enact/sandstone/BodyText';
import PropTypes from 'prop-types';

import css from '../App/App.module.less';

const LOCALES = [
	{ key: 'en-US', label: $L('English') },
	{ key: 'ru-RU', label: $L('Russian') }
];

const SettingsPanel = ({ initialHost, initialToken, initialAutoConnect, onSave, onCancel, updateLocale, ...rest }) => {
	const [host, setHost] = useState(initialHost || '');
	const [token, setToken] = useState(initialToken || '');
	const [autoConnect, setAutoConnect] = useState(Boolean(initialAutoConnect));
	const [locale, setLocale] = useState('');

	const handleLocaleChange = (key) => {
		setLocale(key);
		if (updateLocale) updateLocale(key);
	};

	return (
		<Panel {...rest}>
			<Header title={$L('Settings')} type="mini" />

			<div className={css.formArea}>
				<BodyText className={css.hint}>
					{$L('Control node address and token — the server where xray-core actually runs (router / mini-PC / VPS). Both are set when starting control-node (see its README).')}
				</BodyText>

				<div className={css.field}>
					<div className={css.fieldLabel}>{$L('Address')}</div>
					<Input
						value={host}
						onChange={({ value }) => setHost(value)}
						placeholder="http://192.168.1.10:8787"
					/>
				</div>

				<div className={css.field}>
					<div className={css.fieldLabel}>{$L('Access Token')}</div>
					<Input
						value={token}
						onChange={({ value }) => setToken(value)}
						placeholder={$L('Access Token')}
					/>
				</div>

				<div className={css.field}>
					<div className={css.fieldLabel}>{$L('On startup')}</div>
					<div
						className={`${css.toggleBtn} ${autoConnect ? css.toggleBtnActive : ''}`}
						onClick={() => setAutoConnect((v) => !v)}
						role="button"
						tabIndex={0}
					>
						{autoConnect ? `✓ ${$L('Auto-connect')}` : $L('Auto-connect')}
					</div>
				</div>

				{updateLocale ? (
					<div className={css.localeRow}>
						<div className={css.fieldLabel}>{$L('Language')}</div>
						<div className={css.localeBtns}>
							{LOCALES.map((loc) => (
								<div
									key={loc.key}
									className={`${css.localeBtn} ${locale === loc.key ? css.localeBtnActive : ''}`}
									onClick={() => handleLocaleChange(loc.key)}
									role="button"
									tabIndex={0}
								>
									{loc.label}
								</div>
							))}
						</div>
					</div>
				) : null}

				<div className={css.actionsRow}>
					<Button onClick={() => onSave(host, token, autoConnect)}>{$L('Save')}</Button>
					<Button onClick={onCancel} minWidth={false}>{$L('Cancel')}</Button>
				</div>
			</div>
		</Panel>
	);
};

SettingsPanel.propTypes = {
	initialAutoConnect: PropTypes.bool,
	initialHost: PropTypes.string,
	initialToken: PropTypes.string,
	onCancel: PropTypes.func,
	onSave: PropTypes.func,
	updateLocale: PropTypes.func
};

export default SettingsPanel;
export { SettingsPanel };
