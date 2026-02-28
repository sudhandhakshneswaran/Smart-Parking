const { getDb } = require('../db');
const { v4: uuidv4 } = require('uuid');

function runNightlyReset() {
    try {
        const db = getDb();
        const now = new Date();
        const date = now.toISOString().split('T')[0];

        console.log(`🌙 Running nightly reset for ${date}...`);

        const result = db.transaction(() => {
            // 1. Auto-close all active check-ins
            const closedAt = `${date}T23:59:59.000Z`;
            const updated = db.prepare(`
        UPDATE parking_logs 
        SET checkout_time = ?, auto_closed = 1 
        WHERE checkout_time IS NULL
      `).run(closedAt);

            // 2. Clean expired tokens from blacklist
            const cleaned = db.prepare(`
        DELETE FROM token_blacklist WHERE expires_at < ?
      `).run(now.toISOString());

            return {
                closedBookings: updated.changes,
                cleanedTokens: cleaned.changes
            };
        })();

        // 3. Log the reset
        db.prepare('INSERT INTO audit_logs (id, user_id, action, details) VALUES (?, ?, ?, ?)')
            .run(uuidv4(), null, 'NIGHTLY_RESET', JSON.stringify(result));

        console.log(`✅ Nightly reset complete: ${result.closedBookings} bookings auto-closed, ${result.cleanedTokens} expired tokens cleaned`);
        return result;
    } catch (err) {
        console.error('❌ Nightly reset error:', err);
        throw err;
    }
}

module.exports = { runNightlyReset };
