// src/auth.js
module.exports = function auth(req, res, next) {
	const expected = process.env.CONTROL_TOKEN;
	if (!expected || expected === 'change-me-to-a-long-random-string') {
		// eslint-disable-next-line no-console
		console.warn('[control-node] CONTROL_TOKEN не задан/не изменён — сервис работает без реальной защиты.');
		return next();
	}

	const header = req.headers.authorization || '';
	const token = header.startsWith('Bearer ') ? header.slice(7) : null;

	if (token !== expected) {
		return res.status(401).json({ error: 'unauthorized' });
	}
	return next();
};
