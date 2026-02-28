const express = require('express');
const router = express.Router();
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db');
const { authenticate, requireRole, auditLog } = require('../middleware/auth');

// Helper: get today's date as YYYY-MM-DD
function today() {
    return new Date().toISOString().split('T')[0];
}

// GET /api/slots/available — Available slots for today
router.get('/slots/available', authenticate, requireRole('employee'), (req, res) => {
    try {
        const db = getDb();
        const date = req.query.date || today();

        // Get all active slots
        const allSlots = db.prepare('SELECT * FROM slots WHERE status = ?').all('active');

        // Get occupied slot IDs for this date (where not yet checked out)
        const occupied = db.prepare(`
      SELECT slot_id FROM parking_logs 
      WHERE parking_date = ? AND checkout_time IS NULL
    `).all(date);
        const occupiedIds = new Set(occupied.map(o => o.slot_id));

        const slots = allSlots.map(s => ({
            ...s,
            available: !occupiedIds.has(s.id)
        }));

        // Check if employee already has a booking today
        const myBooking = db.prepare(`
      SELECT * FROM parking_logs WHERE user_id = ? AND parking_date = ?
    `).get(req.user.userId, date);

        res.json({ slots, myBooking: myBooking || null, date });
    } catch (err) {
        console.error('Available slots error:', err);
        res.status(500).json({ error: 'Failed to fetch available slots' });
    }
});

// POST /api/slots/select — Select a slot and check in (transactional)
router.post('/slots/select', authenticate, requireRole('employee'), (req, res) => {
    try {
        const db = getDb();
        const { slot_id } = req.body;
        const date = today();

        if (!slot_id) {
            return res.status(400).json({ error: 'slot_id is required' });
        }

        // Use transaction for concurrency safety
        const result = db.transaction(() => {
            // Check if employee already has a booking today
            const existing = db.prepare(`
        SELECT id FROM parking_logs WHERE user_id = ? AND parking_date = ?
      `).get(req.user.userId, date);

            if (existing) {
                throw new Error('You already have a booking for today. One slot per day allowed.');
            }

            // Check if slot exists and is active
            const slot = db.prepare('SELECT * FROM slots WHERE id = ? AND status = ?').get(slot_id, 'active');
            if (!slot) {
                throw new Error('Slot not found or disabled');
            }

            // Check if slot is already occupied for today
            const slotOccupied = db.prepare(`
        SELECT id FROM parking_logs 
        WHERE slot_id = ? AND parking_date = ? AND checkout_time IS NULL
      `).get(slot_id, date);

            if (slotOccupied) {
                throw new Error('Slot is already occupied');
            }

            // Get user vehicle
            const user = db.prepare('SELECT vehicle_id FROM users WHERE id = ?').get(req.user.userId);

            // Create parking log
            const logId = uuidv4();
            db.prepare(`
        INSERT INTO parking_logs (id, user_id, slot_id, vehicle_id, checkin_time, parking_date)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(logId, req.user.userId, slot_id, user.vehicle_id, new Date().toISOString(), date);

            return { logId, slot_number: slot.slot_number };
        })();

        auditLog(req.user.userId, 'CHECK_IN', { slot_id, date });

        res.status(201).json({
            message: `Checked in to slot ${result.slot_number}`,
            bookingId: result.logId
        });
    } catch (err) {
        console.error('Slot select error:', err.message);
        res.status(400).json({ error: err.message });
    }
});

// POST /api/check-out — Employee checkout
router.post('/check-out', authenticate, requireRole('employee'), (req, res) => {
    try {
        const db = getDb();
        const date = today();

        // Find active check-in
        const booking = db.prepare(`
      SELECT pl.*, s.slot_number FROM parking_logs pl
      JOIN slots s ON s.id = pl.slot_id
      WHERE pl.user_id = ? AND pl.parking_date = ? AND pl.checkout_time IS NULL
    `).get(req.user.userId, date);

        if (!booking) {
            return res.status(400).json({ error: 'No active check-in found' });
        }

        // Set checkout time
        db.prepare(`
      UPDATE parking_logs SET checkout_time = ? WHERE id = ?
    `).run(new Date().toISOString(), booking.id);

        auditLog(req.user.userId, 'CHECK_OUT', { slot_id: booking.slot_id, date });

        res.json({
            message: `Checked out from slot ${booking.slot_number}`,
            checkout_time: new Date().toISOString()
        });
    } catch (err) {
        console.error('Checkout error:', err);
        res.status(500).json({ error: 'Checkout failed' });
    }
});

// GET /api/my-booking — Current booking for a date
router.get('/my-booking', authenticate, requireRole('employee'), (req, res) => {
    try {
        const db = getDb();
        const date = req.query.date || today();

        const booking = db.prepare(`
      SELECT pl.*, s.slot_number FROM parking_logs pl
      JOIN slots s ON s.id = pl.slot_id
      WHERE pl.user_id = ? AND pl.parking_date = ?
    `).get(req.user.userId, date);

        res.json({ booking: booking || null, date });
    } catch (err) {
        console.error('My booking error:', err);
        res.status(500).json({ error: 'Failed to fetch booking' });
    }
});

module.exports = router;
