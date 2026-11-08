const sqlite3 = require('sqlite3').verbose();
const path = require('node:path');

const DB_PATH = process.env.DB_PATH ||
    path.join(__dirname, 'database', 'users.db');

const db = new sqlite3.Database(DB_PATH);

function runRaw(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function (error) {
            if (error) return reject(error);

            resolve({
                lastID: this.lastID,
                changes: this.changes
            });
        });
    });
}

function getRaw(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (error, row) => {
            if (error) return reject(error);
            resolve(row);
        });
    });
}

function allRaw(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, params, (error, rows) => {
            if (error) return reject(error);
            resolve(rows);
        });
    });
}

async function initializeDatabase() {
    await runRaw('PRAGMA foreign_keys = ON');

    await runRaw(`
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'user'
                CHECK(role IN ('admin', 'user'))
        )
    `);

    const columns = await allRaw("PRAGMA table_info(users)");
    const hasRole = columns.some(column => column.name === 'role');

    if (!hasRole) {
        await runRaw(
            "ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('admin', 'user'))"
        );
    }

    await runRaw(`
        CREATE TABLE IF NOT EXISTS activity_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            username TEXT,
            activity TEXT NOT NULL,
            ip_address TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id)
                ON DELETE SET NULL
        )
    `);

    await runRaw(`
        CREATE TABLE IF NOT EXISTS http_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            method TEXT NOT NULL,
            endpoint TEXT NOT NULL,
            status_code INTEGER NOT NULL,
            response_time_ms REAL NOT NULL,
            ip_address TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
    `);

    await runRaw(`
        CREATE TABLE IF NOT EXISTS security_events (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            username TEXT,
            event_type TEXT NOT NULL,
            description TEXT NOT NULL,
            ip_address TEXT,
            created_at TEXT NOT NULL DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(id)
                ON DELETE SET NULL
        )
    `);

    await runRaw(`
        CREATE INDEX IF NOT EXISTS idx_activity_logs_created
        ON activity_logs(created_at)
    `);

    await runRaw(`
        CREATE INDEX IF NOT EXISTS idx_activity_logs_user
        ON activity_logs(user_id)
    `);

    await runRaw(`
        CREATE INDEX IF NOT EXISTS idx_http_logs_created
        ON http_logs(created_at)
    `);

    await runRaw(`
        CREATE INDEX IF NOT EXISTS idx_http_logs_endpoint
        ON http_logs(endpoint)
    `);

    await runRaw(`
        CREATE INDEX IF NOT EXISTS idx_security_events_created
        ON security_events(created_at)
    `);

       await runRaw(`
        CREATE INDEX IF NOT EXISTS idx_security_events_type
        ON security_events(event_type)
    `);

    await runRaw(`
        CREATE TABLE IF NOT EXISTS jwt_denylist (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            token_hash TEXT NOT NULL UNIQUE,
            expires_at INTEGER NOT NULL,
            created_at TEXT NOT NULL DEFAULT (datetime('now'))
        )
    `);

    await runRaw(`
        CREATE INDEX IF NOT EXISTS idx_jwt_denylist_expires
        ON jwt_denylist(expires_at)
    `);
}

const ready = initializeDatabase();

async function run(sql, params = []) {
    await ready;
    return runRaw(sql, params);
}

async function get(sql, params = []) {
    await ready;
    return getRaw(sql, params);
}

async function all(sql, params = []) {
    await ready;
    return allRaw(sql, params);
}

module.exports = {
    db,
    ready,
    run,
    get,
    all
};
