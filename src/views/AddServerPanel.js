import { useState } from 'react';
import $L from '@enact/i18n/$L';
import Header from '@enact/sandstone/Panels/Header';
import Panel from '@enact/sandstone/Panels/Panel';
import Button from '@enact/sandstone/Button';
import Input from '@enact/sandstone/Input';
import BodyText from '@enact/sandstone/BodyText';
import PropTypes from 'prop-types';

import { parseConfigLink } from '../data/configLinkParser';
import QrReceiver from '../components/QrReceiver';
import css from '../App/App.module.less';

const AddServerPanel = ({ onSave, onImportSubscription, onCancel, controlHost, ...rest }) => {
	const [link, setLink] = useState('');
	const [error, setError] = useState('');
	const [subUrl, setSubUrl] = useState('');
	const [subStatus, setSubStatus] = useState('');
	const [showQr, setShowQr] = useState(false);

	const handleSave = () => {
		const parsed = parseConfigLink(link);
		if (!parsed) {
			setError($L('Could not parse the link. Check vless:// / vmess:// / trojan:// format.'));
			return;
		}
		onSave(parsed);
		setLink('');
	};

	const handleImport = async () => {
		if (!subUrl.trim()) return;
		setSubStatus($L('Loading'));
		try {
			const count = await onImportSubscription(subUrl.trim());
			setSubStatus(`${$L('Imported servers')}: ${count}`);
		} catch (e) {
			setSubStatus(`${$L('Import failed')}: ${e.message}`);
		}
	};

	const handleQrLink = (rawLink) => {
		setShowQr(false);
		const parsed = parseConfigLink(rawLink);
		if (parsed) {
			onSave(parsed);
		} else {
			setLink(rawLink);
			setError($L('Could not parse the link. Check vless:// / vmess:// / trojan:// format.'));
		}
	};

	return (
		<Panel {...rest}>
			<Header title={$L('Add server')} type="mini" />

			<div className={css.formArea}>
				<BodyText className={css.hint}>
					{$L('Paste a share link from your panel (3x-ui, Marzban, etc.)')}
				</BodyText>

				<div className={css.field}>
					<Input
						value={link}
						onChange={({ value }) => {
							setLink(value);
							setError('');
						}}
						placeholder="vless://..."
					/>
				</div>

				{error ? <div className={css.errorText}>{error}</div> : null}

				<div className={css.actionsRow}>
					<Button onClick={handleSave}>{$L('Save')}</Button>
					{controlHost ? (
						<Button onClick={() => setShowQr(true)}>{$L('QR')}</Button>
					) : null}
					<Button onClick={onCancel} minWidth={false}>{$L('Cancel')}</Button>
				</div>

				<div className={css.subscriptionRow}>
					<div className={css.fieldLabel}>{$L('Import from Subscription')}</div>
					<BodyText className={css.hint}>
						{$L('Subscription link — the control node will download and parse the server list (no CORS issues).')}
					</BodyText>
					<div className={css.field}>
						<Input
							value={subUrl}
							onChange={({ value }) => setSubUrl(value)}
							placeholder="https://panel.example.com/sub/xxxxx"
						/>
					</div>
					<div className={css.actionsRow}>
						<Button onClick={handleImport}>{$L('Import')}</Button>
					</div>
					{subStatus ? <div className={css.hint} style={{ marginTop: 10 }}>{subStatus}</div> : null}
				</div>
			</div>

			{showQr && controlHost ? (
				<QrReceiver
					host={controlHost}
					onLink={handleQrLink}
					onCancel={() => setShowQr(false)}
				/>
			) : null}
		</Panel>
	);
};

AddServerPanel.propTypes = {
	controlHost: PropTypes.string,
	onCancel: PropTypes.func,
	onImportSubscription: PropTypes.func,
	onSave: PropTypes.func
};

export default AddServerPanel;
export { AddServerPanel };
