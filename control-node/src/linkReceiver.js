const crypto = require('crypto');

const sessions = new Map();
const TTL_MS = 5 * 60 * 1000;

setInterval(() => {
	const now = Date.now();
	for (const [token, s] of sessions) {
		if (now - s.createdAt > TTL_MS) sessions.delete(token);
	}
}, 60_000);

function createSession() {
	const token = crypto.randomBytes(16).toString('hex');
	const session = { token, link: null, createdAt: Date.now() };
	sessions.set(token, session);
	setTimeout(() => sessions.delete(token), TTL_MS);
	return session;
}

function getSession(token) {
	return sessions.get(token) || null;
}

function submitLink(token, link) {
	const session = sessions.get(token);
	if (!session || session.link) return false;
	session.link = link;
	return true;
}

module.exports = { createSession, getSession, submitLink };
