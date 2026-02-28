const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db');
const { authenticate, requireRole, auditLog } = require('../middleware/auth');

function today() {
    return new Date().toISOString().split('T')[0];
}

// GET /api/users/pending — List pending registrations
router.get('/users/pending', authenticate, requireRole('admin'), (req, res) => {
    try {
        const db = getDb();
        const pending = db.prepare(`
      SELECT id, employee_id, name, email, vehicle_id, role, status, created_at 
      FROM users WHERE status = 'pending'
      ORDER BY created_at DESC
    `).all();
        res.json({ users: pending });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch pending users' });
    }
});

// POST /api/users/approve — Approve or reject user
router.post('/users/approve', authenticate, requireRole('admin'), (req, res) => {
    try {
        const { user_id, action } = req.body;
        if (!user_id || !['approved', 'rejected'].includes(action)) {
            return res.status(400).json({ error: 'user_id and action (approved/rejected) are required' });
        }

        const db = getDb();
        const user = db.prepare('SELECT * FROM users WHERE id = ?').get(user_id);
        if (!user) return res.status(404).json({ error: 'User not found' });

        db.prepare('UPDATE users SET status = ? WHERE id = ?').run(action, user_id);

        auditLog(req.user.userId, `USER_${action.toUpperCase()}`, { target_user: user_id, employee_id: user.employee_id });

        res.json({ message: `User ${user.employee_id} has been ${action}` });
    } catch (err) {
        res.status(500).json({ error: 'Failed to update user status' });
    }
});

// GET /api/users/all — List all users (for admin)
router.get('/users/all', authenticate, requireRole('admin'), (req, res) => {
    try {
        const db = getDb();
        const users = db.prepare(`
      SELECT id, employee_id, name, email, vehicle_id, role, status, created_at 
      FROM users ORDER BY created_at DESC
    `).all();
        res.json({ users });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch users' });
    }
});

// POST /api/slots/add — Add parking slot
router.post('/slots/add', authenticate, requireRole('admin'), (req, res) => {
    try {
        const { slot_number } = req.body;
        if (!slot_number) return res.status(400).json({ error: 'slot_number is required' });

        const db = getDb();
        const existing = db.prepare('SELECT id FROM slots WHERE slot_number = ?').get(slot_number);
        if (existing) return res.status(409).json({ error: 'Slot number already exists' });

        const id = uuidv4();
        db.prepare('INSERT INTO slots (id, slot_number, status) VALUES (?, ?, ?)').run(id, slot_number, 'active');

        auditLog(req.user.userId, 'SLOT_ADDED', { slot_number });

        res.status(201).json({ message: `Slot ${slot_number} added`, id });
    } catch (err) {
        res.status(500).json({ error: 'Failed to add slot' });
    }
});

// DELETE /api/slots/:id — Delete a slot
router.delete('/slots/:id', authenticate, requireRole('admin'), (req, res) => {
    try {
        const db = getDb();
        const slot = db.prepare('SELECT * FROM slots WHERE id = ?').get(req.params.id);
        if (!slot) return res.status(404).json({ error: 'Slot not found' });

        // Check if slot has active booking
        const activeBooking = db.prepare(`
      SELECT id FROM parking_logs WHERE slot_id = ? AND checkout_time IS NULL
    `).get(req.params.id);

        if (activeBooking) {
            return res.status(400).json({ error: 'Cannot delete slot with active booking. Force checkout first.' });
        }

        db.prepare('UPDATE slots SET status = ? WHERE id = ?').run('disabled', req.params.id);

        auditLog(req.user.userId, 'SLOT_DISABLED', { slot_number: slot.slot_number });

        res.json({ message: `Slot ${slot.slot_number} disabled` });
    } catch (err) {
        res.status(500).json({ error: 'Failed to delete slot' });
    }
});

// GET /api/slots/all — List all slots (for admin)
router.get('/slots/all', authenticate, requireRole('admin'), (req, res) => {
    try {
        const db = getDb();
        const date = req.query.date || today();
        const slots = db.prepare('SELECT * FROM slots ORDER BY slot_number').all();

        // Get occupancy info for the date
        const logs = db.prepare(`
      SELECT pl.slot_id, pl.user_id, pl.checkin_time, pl.checkout_time, pl.auto_closed,
             u.employee_id, u.name, u.vehicle_id as user_vehicle
      FROM parking_logs pl
      JOIN users u ON u.id = pl.user_id
      WHERE pl.parking_date = ?
    `).all(date);

        const logMap = {};
        logs.forEach(l => { logMap[l.slot_id] = l; });

        const enriched = slots.map(s => ({
            ...s,
            occupancy: logMap[s.id] || null
        }));

        res.json({ slots: enriched, date });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch slots' });
    }
});

// GET /api/parking/daily — Daily parking overview
router.get('/parking/daily', authenticate, requireRole('admin', 'validator'), (req, res) => {
    try {
        const db = getDb();
        const date = req.query.date || today();

        const logs = db.prepare(`
      SELECT pl.*, s.slot_number, u.employee_id, u.name, u.vehicle_id as user_vehicle
      FROM parking_logs pl
      JOIN slots s ON s.id = pl.slot_id
      JOIN users u ON u.id = pl.user_id
      WHERE pl.parking_date = ?
      ORDER BY pl.checkin_time DESC
    `).all(date);

        const active = logs.filter(l => !l.checkout_time);
        const completed = logs.filter(l => l.checkout_time);

        // Get flags for this date
        const flags = db.prepare(`
      SELECT f.*, s.slot_number, u.name as flagged_by_name
      FROM flags f
      JOIN slots s ON s.id = f.slot_id
      JOIN users u ON u.id = f.flagged_by
      WHERE DATE(f.created_at) = ?
      ORDER BY f.created_at DESC
    `).all(date);

        // Stats
        const totalSlots = db.prepare('SELECT COUNT(*) as cnt FROM slots WHERE status = ?').get('active').cnt;

        res.json({
            date,
            stats: {
                totalSlots,
                activeCheckins: active.length,
                completedCheckouts: completed.length,
                flaggedVehicles: flags.length,
                occupancyRate: totalSlots > 0 ? Math.round((active.length / totalSlots) * 100) : 0
            },
            active,
            completed,
            flags
        });
    } catch (err) {
        console.error('Daily parking error:', err);
        res.status(500).json({ error: 'Failed to fetch daily data' });
    }
});

// POST /api/force-checkout — Admin force checkout
router.post('/force-checkout', authenticate, requireRole('admin'), (req, res) => {
    try {
        const { log_id } = req.body;
        if (!log_id) return res.status(400).json({ error: 'log_id is required' });

        const db = getDb();
        const log = db.prepare('SELECT * FROM parking_logs WHERE id = ? AND checkout_time IS NULL').get(log_id);
        if (!log) return res.status(404).json({ error: 'No active booking found' });

        db.prepare('UPDATE parking_logs SET checkout_time = ?, auto_closed = 1 WHERE id = ?')
            .run(new Date().toISOString(), log_id);

        auditLog(req.user.userId, 'FORCE_CHECKOUT', { log_id, user_id: log.user_id, slot_id: log.slot_id });

        res.json({ message: 'Force checkout completed' });
    } catch (err) {
        res.status(500).json({ error: 'Force checkout failed' });
    }
});

module.exports = router;
