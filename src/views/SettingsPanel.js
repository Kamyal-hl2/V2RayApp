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

const SettingsPanel = ({ initialHost, initialToken, initialAutoConnect, initialTunnelMode, onSave, onCancel, updateLocale, ...rest }) => {
	const [tunnelMode, setTunnelModeState] = useState(initialTunnelMode || 'remote');
	const [host, setHost] = useState(initialHost || (initialTunnelMode === 'local' ? 'http://127.0.0.1:18787' : ''));
	const [token, setToken] = useState(initialToken || '');
	const [autoConnect, setAutoConnect] = useState(Boolean(initialAutoConnect));
	const [locale, setLocale] = useState('');

	const handleLocaleChange = (key) => {
		setLocale(key);
		if (updateLocale) updateLocale(key);
	};

	const handleModeChange = (mode) => {
		setTunnelModeState(mode);
		if (mode === 'local') {
			setHost('http://127.0.0.1:18787');
			setToken('');
		}
	};

	const handleSave = () => {
		onSave(tunnelMode, tunnelMode === 'local' ? '' : host, tunnelMode === 'local' ? '' : token, autoConnect);
	};

	return (
		<Panel {...rest}>
			<Header title={$L('Settings')} type="mini" />

			<div className={css.formArea}>
				<div className={css.field}>
					<div className={css.fieldLabel}>{$L('Tunnel mode')}</div>
					<div className={css.modeToggle}>
						<div
							className={`${css.toggleBtn} ${tunnelMode === 'local' ? css.toggleBtnActive : ''}`}
							onClick={() => handleModeChange('local')}
							role="button"
							tabIndex={0}
						>
							{$L('Local (built-in)')}
						</div>
						<div
							className={`${css.toggleBtn} ${tunnelMode === 'remote' ? css.toggleBtnActive : ''}`}
							onClick={() => handleModeChange('remote')}
							role="button"
							tabIndex={0}
						>
							{$L('Remote (external)')}
						</div>
					</div>
				</div>

				{tunnelMode === 'remote' ? (
					<>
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
					</>
				) : (
					<BodyText className={css.hint}>
						{$L('Using built-in native tunnel service on this TV. The SOCKS5 proxy is available on 127.0.0.1:10808.')}
					</BodyText>
				)}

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
					<Button onClick={handleSave}>{$L('Save')}</Button>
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
	initialTunnelMode: PropTypes.string,
	onCancel: PropTypes.func,
	onSave: PropTypes.func,
	updateLocale: PropTypes.func
};

export default SettingsPanel;
export { SettingsPanel };
