import { useState, useEffect, useRef } from 'react';
import $L from '@enact/i18n/$L';
import PropTypes from 'prop-types';
import QRCode from 'qrcode';

import remoteControlClient from '../services/remoteControlClient';
import css from '../App/App.module.less';

const POLL_MS = 2000;

const QrReceiver = ({ host, onLink, onCancel }) => {
	const [qrDataUrl, setQrDataUrl] = useState('');
	const [status, setStatus] = useState($L('Connecting'));
	const canvasRef = useRef(null);
	const pollRef = useRef(null);
	const tokenRef = useRef(null);

	useEffect(() => {
		let cancelled = false;
		(async () => {
			try {
				const { token, url } = await remoteControlClient.createReceiveSession(host);
				if (cancelled) return;
				tokenRef.current = token;
				setStatus($L('Scan QR with your phone'));

				const canvas = canvasRef.current;
				if (canvas) {
					QRCode.toCanvas(canvas, url, { width: 280, margin: 2, color: { dark: '#e6edf3', light: '#161b22' } });
				}

				pollRef.current = setInterval(async () => {
					try {
						const res = await remoteControlClient.pollReceiveLink(host, token);
						if (res.link) {
							clearInterval(pollRef.current);
							pollRef.current = null;
							onLink(res.link);
						}
					} catch (e) {
						// ignore poll errors
					}
				}, POLL_MS);
			} catch (e) {
				if (!cancelled) setStatus(`${$L('Error')}: ${e.message}`);
			}
		})();
		return () => {
			cancelled = true;
			if (pollRef.current) clearInterval(pollRef.current);
		};
	}, [host, onLink]);

	return (
		<div className={css.qrOverlay}>
			<div className={css.qrCard}>
				<div className={css.qrTitle}>{$L('Receive from phone')}</div>
				<canvas ref={canvasRef} className={css.qrCanvas} />
				<div className={css.qrStatus}>{status}</div>
				<div className={css.qrHint}>
					{$L('Scan the QR code with your phone, then paste a share link on the opened page.')}
				</div>
				<div className={css.actionsRow}>
					<div className={css.toolBtn} onClick={onCancel} role="button" tabIndex={0}>
						{$L('Cancel')}
					</div>
				</div>
			</div>
		</div>
	);
};

QrReceiver.propTypes = {
	host: PropTypes.string.isRequired,
	onCancel: PropTypes.func.isRequired,
	onLink: PropTypes.func.isRequired
};

export default QrReceiver;
export { QrReceiver };
