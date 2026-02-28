const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

const DB_PATH = path.join(__dirname, '..', 'parking.db');
const SCHEMA_PATH = path.join(__dirname, 'schema.sql');

let db;

function getDb() {
  if (!db) {
    db = new Database(DB_PATH);
    db.pragma('journal_mode = WAL');
    db.pragma('foreign_keys = ON');
    initializeSchema();
    seedData();
  }
  return db;
}

function initializeSchema() {
  const schema = fs.readFileSync(SCHEMA_PATH, 'utf-8');
  db.exec(schema);
  console.log('✅ Database schema initialized');
}

function seedData() {
  // Seed default admin if not exists
  const admin = db.prepare('SELECT id FROM users WHERE employee_id = ?').get('ADMIN001');
  if (!admin) {
    const hash = bcrypt.hashSync('admin123', 10);
    db.prepare(`
      INSERT INTO users (id, employee_id, name, email, vehicle_id, password_hash, role, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(uuidv4(), 'ADMIN001', 'System Admin', 'admin@parking.com', null, hash, 'admin', 'approved');
    console.log('✅ Default admin seeded (ADMIN001 / admin123)');
  }

  // Seed default validator if not exists
  const validator = db.prepare('SELECT id FROM users WHERE employee_id = ?').get('VAL001');
  if (!validator) {
    const hash = bcrypt.hashSync('validator123', 10);
    db.prepare(`
      INSERT INTO users (id, employee_id, name, email, vehicle_id, password_hash, role, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(uuidv4(), 'VAL001', 'Default Validator', 'validator@parking.com', null, hash, 'validator', 'approved');
    console.log('✅ Default validator seeded (VAL001 / validator123)');
  }

  // Seed sample slots if none exist
  const slotCount = db.prepare('SELECT COUNT(*) as cnt FROM slots').get();
  if (slotCount.cnt === 0) {
    const insertSlot = db.prepare('INSERT INTO slots (id, slot_number, status) VALUES (?, ?, ?)');
    const insertMany = db.transaction((slots) => {
      for (const s of slots) insertSlot.run(s.id, s.slot_number, s.status);
    });

    const slots = [];
    // Create 20 parking slots: A1-A10, B1-B10
    for (let i = 1; i <= 10; i++) {
      slots.push({ id: uuidv4(), slot_number: `A${i}`, status: 'active' });
      slots.push({ id: uuidv4(), slot_number: `B${i}`, status: 'active' });
    }
    insertMany(slots);
    console.log('✅ 20 sample parking slots seeded (A1-A10, B1-B10)');
  }
}

module.exports = { getDb };
