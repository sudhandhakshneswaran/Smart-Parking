-- Users table
CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    employee_id TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    vehicle_id TEXT,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('employee', 'admin', 'validator')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Slots table
CREATE TABLE IF NOT EXISTS slots (
    id TEXT PRIMARY KEY,
    slot_number TEXT UNIQUE NOT NULL,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Parking Logs table
CREATE TABLE IF NOT EXISTS parking_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    slot_id TEXT NOT NULL,
    vehicle_id TEXT,
    checkin_time DATETIME NOT NULL,
    checkout_time DATETIME,
    auto_closed INTEGER DEFAULT 0,
    parking_date DATE NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (slot_id) REFERENCES slots(id)
);

-- One slot per employee per day
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_parking_date 
ON parking_logs(user_id, parking_date);

-- One assignment per slot per day (only for active — not yet checked out)
-- Note: SQLite doesn't support partial unique indexes with WHERE, 
-- so we enforce this in application logic with transactions.

-- Flags table
CREATE TABLE IF NOT EXISTS flags (
    id TEXT PRIMARY KEY,
    slot_id TEXT NOT NULL,
    flagged_by TEXT NOT NULL,
    vehicle_found TEXT,
    remarks TEXT,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved')),
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (slot_id) REFERENCES slots(id),
    FOREIGN KEY (flagged_by) REFERENCES users(id)
);

-- Audit logs table
CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT,
    action TEXT NOT NULL,
    details TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- Token blacklist (for logout)
CREATE TABLE IF NOT EXISTS token_blacklist (
    token TEXT PRIMARY KEY,
    expires_at DATETIME NOT NULL
);
