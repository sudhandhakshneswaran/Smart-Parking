const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
const path = require('path');

// Load env
require('dotenv').config({ path: path.join(__dirname, '.env') });

const { getDb } = require('./db');
const { runNightlyReset } = require('./jobs/nightlyReset');
const { authenticate, requireRole } = require('./middleware/auth');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Request logging
app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
        const duration = Date.now() - start;
        console.log(`${req.method} ${req.originalUrl} ${res.statusCode} ${duration}ms`);
    });
    next();
});

// Initialize database
getDb();

// Mount routes
const authRoutes = require('./routes/auth');
const employeeRoutes = require('./routes/employee');
const adminRoutes = require('./routes/admin');
const validatorRoutes = require('./routes/validator');

app.use('/api', authRoutes);
app.use('/api', employeeRoutes);
app.use('/api', adminRoutes);
app.use('/api', validatorRoutes);

// Debug endpoint: trigger nightly reset manually (admin only)
app.post('/api/admin/trigger-reset', authenticate, requireRole('admin'), (req, res) => {
    try {
        const result = runNightlyReset();
        res.json({ message: 'Nightly reset triggered', result });
    } catch (err) {
        res.status(500).json({ error: 'Reset failed' });
    }
});

// Health check
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Schedule nightly reset at midnight
cron.schedule('0 0 * * *', () => {
    console.log('⏰ Scheduled nightly reset triggered');
    runNightlyReset();
}, {
    timezone: 'Asia/Kolkata'
});

// Start server
app.listen(PORT, () => {
    console.log(`\n🚗 Smart Parking Server running on http://localhost:${PORT}`);
    console.log(`📋 API docs:`);
    console.log(`   POST /api/register    — Employee registration`);
    console.log(`   POST /api/login       — Login`);
    console.log(`   POST /api/logout      — Logout`);
    console.log(`   GET  /api/slots/available — Available slots`);
    console.log(`   POST /api/slots/select    — Select slot & check-in`);
    console.log(`   POST /api/check-out       — Checkout`);
    console.log(`   GET  /api/my-booking      — My booking`);
    console.log(`   GET  /api/users/pending   — Pending users (admin)`);
    console.log(`   POST /api/users/approve   — Approve user (admin)`);
    console.log(`   GET  /api/parking/daily   — Daily overview (admin/validator)`);
    console.log(`   POST /api/flags/create    — Flag vehicle (validator)`);
    console.log(`   GET  /api/health          — Health check`);
    console.log(`\n🔑 Default admin: ADMIN001 / admin123`);
    console.log(`🔑 Default validator: VAL001 / validator123\n`);
});

module.exports = app;
