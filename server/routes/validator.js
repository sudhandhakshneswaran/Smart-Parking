const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db');
const { authenticate, requireRole, auditLog } = require('../middleware/auth');

// GET /api/slots/list — All active slots (for validator flag dropdown)
router.get('/slots/list', authenticate, requireRole('validator'), (req, res) => {
    try {
        const db = getDb();
        const slots = db.prepare('SELECT id, slot_number, status FROM slots WHERE status = ? ORDER BY slot_number').all('active');
        res.json({ slots });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch slots' });
    }
});

// POST /api/flags/create — Flag unauthorized vehicle
router.post('/flags/create', authenticate, requireRole('validator'), (req, res) => {
    try {
        const { slot_id, vehicle_found, remarks } = req.body;
        if (!slot_id) return res.status(400).json({ error: 'slot_id is required' });
        if (!vehicle_found || !vehicle_found.trim()) {
            return res.status(400).json({ error: 'Vehicle number is required — please enter the vehicle number found at the slot' });
        }

        const db = getDb();
        const slot = db.prepare('SELECT * FROM slots WHERE id = ?').get(slot_id);
        if (!slot) return res.status(404).json({ error: 'Slot not found' });

        const id = uuidv4();
        db.prepare(`
      INSERT INTO flags (id, slot_id, flagged_by, vehicle_found, remarks, status)
      VALUES (?, ?, ?, ?, ?, 'open')
    `).run(id, slot_id, req.user.userId, vehicle_found.trim(), remarks || null);

        auditLog(req.user.userId, 'FLAG_CREATED', { slot_id, vehicle_found: vehicle_found.trim() });

        res.status(201).json({ message: `Flag created for slot ${slot.slot_number} — vehicle ${vehicle_found.trim()}`, flagId: id });
    } catch (err) {
        console.error('Flag create error:', err);
        res.status(500).json({ error: 'Failed to create flag' });
    }
});

// GET /api/flags — Get flags
router.get('/flags', authenticate, requireRole('validator', 'admin'), (req, res) => {
    try {
        const db = getDb();
        const flags = db.prepare(`
      SELECT f.*, s.slot_number, u.name as flagged_by_name
      FROM flags f
      JOIN slots s ON s.id = f.slot_id
      JOIN users u ON u.id = f.flagged_by
      ORDER BY f.created_at DESC
      LIMIT 50
    `).all();
        res.json({ flags });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch flags' });
    }
});

module.exports = router;
