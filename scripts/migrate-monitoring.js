const sqlite3 = require('sqlite3').verbose();
const path = require('node:path');

const dbPath = path.join(__dirname, '..', 'database', 'users.db');
const db = new sqlite3.Database(dbPath);

function run(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, params, function (err) {
            if (err) return reject(err);
            resolve(this);
        });
    });
}

function get(sql, params = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, params, (err, row) => {
            if (err) return reject(err);
            resolve(row);
        });
    });
}

async function migrate() {
    try {
        await run('PRAGMA foreign_keys = ON');
        await run('BEGIN IMMEDIATE TRANSACTION');

        const columns = await get(
            "SELECT COUNT(*) AS total FROM pragma_table_info('users') WHERE name = 'role'"
        );

        if (columns.total === 0) {
            await run(
                "ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('admin', 'user'))"
            );
            console.log('[OK] Kolom role berhasil ditambahkan.');
        } else {
            console.log('[SKIP] Kolom role sudah tersedia.');
        }

        await run(`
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

        await run(`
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

        await run(`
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

        await run(`
            CREATE INDEX IF NOT EXISTS idx_activity_logs_created
            ON activity_logs(created_at)
        `);

        await run(`
            CREATE INDEX IF NOT EXISTS idx_activity_logs_user
            ON activity_logs(user_id)
        `);

        await run(`
            CREATE INDEX IF NOT EXISTS idx_http_logs_created
            ON http_logs(created_at)
        `);

        await run(`
            CREATE INDEX IF NOT EXISTS idx_http_logs_endpoint
            ON http_logs(endpoint)
        `);

        await run(`
            CREATE INDEX IF NOT EXISTS idx_security_events_created
            ON security_events(created_at)
        `);

        await run(`
            CREATE INDEX IF NOT EXISTS idx_security_events_type
            ON security_events(event_type)
        `);

        const result = await get(`
            SELECT
                COUNT(*) AS total_users,
                SUM(CASE WHEN role = 'user' THEN 1 ELSE 0 END) AS regular_users,
                SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS admins
            FROM users
        `);

        await run('COMMIT');

        console.log('\n=== MIGRASI BERHASIL ===');
        console.table(result);
        console.log('Tabel monitoring berhasil diperiksa/dibuat.');

    } catch (error) {
        try {
            await run('ROLLBACK');
        } catch (_) {}

        console.error('\n[MIGRASI GAGAL]', error.message);
        process.exitCode = 1;
    } finally {
        db.close();
    }
}

migrate();
