const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../db');
const { authenticate, JWT_SECRET, auditLog } = require('../middleware/auth');

// POST /api/register — Employee self-registration
router.post('/register', (req, res) => {
    try {
        const { employee_id, name, email, vehicle_id, password } = req.body;

        if (!employee_id || !name || !email || !password) {
            return res.status(400).json({ error: 'employee_id, name, email, and password are required' });
        }

        const db = getDb();

        // Check uniqueness
        const existing = db.prepare('SELECT id FROM users WHERE employee_id = ? OR email = ?').get(employee_id, email);
        if (existing) {
            return res.status(409).json({ error: 'Employee ID or email already registered' });
        }

        const hash = bcrypt.hashSync(password, 10);
        const id = uuidv4();

        db.prepare(`
      INSERT INTO users (id, employee_id, name, email, vehicle_id, password_hash, role, status)
      VALUES (?, ?, ?, ?, ?, ?, 'employee', 'pending')
    `).run(id, employee_id, name, email, vehicle_id || null, hash);

        res.status(201).json({
            message: 'Registration successful. Awaiting admin approval.',
            userId: id
        });
    } catch (err) {
        console.error('Register error:', err);
        res.status(500).json({ error: 'Registration failed' });
    }
});

// POST /api/login
router.post('/login', (req, res) => {
    try {
        const { employee_id, password } = req.body;

        if (!employee_id || !password) {
            return res.status(400).json({ error: 'employee_id and password are required' });
        }

        const db = getDb();
        const user = db.prepare('SELECT * FROM users WHERE employee_id = ?').get(employee_id);

        if (!user || !bcrypt.compareSync(password, user.password_hash)) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        if (user.status !== 'approved') {
            return res.status(403).json({ error: `Account is ${user.status}. Please contact admin.` });
        }

        const token = jwt.sign(
            { userId: user.id, employeeId: user.employee_id, role: user.role, name: user.name },
            JWT_SECRET,
            { expiresIn: '12h' }
        );

        auditLog(user.id, 'LOGIN', { employee_id });

        res.json({
            token,
            user: {
                id: user.id,
                employee_id: user.employee_id,
                name: user.name,
                email: user.email,
                role: user.role,
                vehicle_id: user.vehicle_id
            }
        });
    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'Login failed' });
    }
});

// POST /api/logout
router.post('/logout', authenticate, (req, res) => {
    try {
        const db = getDb();
        const decoded = jwt.decode(req.token);
        const expiresAt = new Date(decoded.exp * 1000).toISOString();

        db.prepare('INSERT OR IGNORE INTO token_blacklist (token, expires_at) VALUES (?, ?)')
            .run(req.token, expiresAt);

        auditLog(req.user.userId, 'LOGOUT', {});

        res.json({ message: 'Logged out successfully' });
    } catch (err) {
        console.error('Logout error:', err);
        res.status(500).json({ error: 'Logout failed' });
    }
});

// GET /api/me — Get current user profile
router.get('/me', authenticate, (req, res) => {
    try {
        const db = getDb();
        const user = db.prepare('SELECT id, employee_id, name, email, vehicle_id, role, status, created_at FROM users WHERE id = ?')
            .get(req.user.userId);
        if (!user) return res.status(404).json({ error: 'User not found' });
        res.json({ user });
    } catch (err) {
        res.status(500).json({ error: 'Failed to fetch profile' });
    }
});

module.exports = router;
