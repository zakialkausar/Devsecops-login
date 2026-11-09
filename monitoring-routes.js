const express = require('express');

function createMonitoringRouter({ authenticate, requireAdmin, get, all }) {
    const router = express.Router();

    // Statistik utama
    router.get('/stats', authenticate, requireAdmin, async (req, res) => {
        try {
            const stats = await get(`
                SELECT
                    (SELECT COUNT(*) FROM users) AS total_users,
                    (SELECT COUNT(*) FROM users WHERE role = 'admin') AS total_admins,
                    (SELECT COUNT(*) FROM activity_logs) AS total_activities,
                    (SELECT COUNT(*) FROM activity_logs WHERE activity = 'LOGIN') AS successful_logins,
                    (SELECT COUNT(*) FROM security_events WHERE event_type = 'LOGIN_FAILURE') AS failed_logins,
                    (SELECT COUNT(*) FROM security_events WHERE event_type = 'CSRF_FAILURE') AS csrf_failures,
                    (SELECT COUNT(*) FROM http_logs) AS total_requests,
                    (SELECT ROUND(AVG(response_time_ms), 2) FROM http_logs) AS avg_response_time,
                    (SELECT COUNT(*) FROM http_logs WHERE status_code >= 400 AND status_code < 500) AS client_errors,
                    (SELECT COUNT(*) FROM http_logs WHERE status_code >= 500) AS server_errors
            `);

            res.json(stats);
        } catch (error) {
            console.error('[ADMIN STATS ERROR]', error.message);
            res.status(500).json({ message: 'Gagal mengambil statistik monitoring' });
        }
    });

    // Riwayat aktivitas
    router.get('/activity', authenticate, requireAdmin, async (req, res) => {
        try {
            const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 100);
            const offset = Math.max(Number.parseInt(req.query.offset, 10) || 0, 0);

            const rows = await all(`
                SELECT id, user_id, username, activity, ip_address, created_at
                FROM activity_logs
                ORDER BY id DESC
                LIMIT ? OFFSET ?
            `, [limit, offset]);

            res.json({ data: rows, limit, offset });
        } catch (error) {
            console.error('[ADMIN ACTIVITY ERROR]', error.message);
            res.status(500).json({ message: 'Gagal mengambil aktivitas pengguna' });
        }
    });

    // Security events
    router.get('/security-events', authenticate, requireAdmin, async (req, res) => {
        try {
            const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 100);
            const offset = Math.max(Number.parseInt(req.query.offset, 10) || 0, 0);

            const rows = await all(`
                SELECT id, user_id, username, event_type, description, ip_address, created_at
                FROM security_events
                ORDER BY id DESC
                LIMIT ? OFFSET ?
            `, [limit, offset]);

            res.json({ data: rows, limit, offset });
        } catch (error) {
            console.error('[ADMIN SECURITY ERROR]', error.message);
            res.status(500).json({ message: 'Gagal mengambil security events' });
        }
    });

    // HTTP logs
    router.get('/http-logs', authenticate, requireAdmin, async (req, res) => {
        try {
            const limit = Math.min(Math.max(Number.parseInt(req.query.limit, 10) || 20, 1), 100);
            const offset = Math.max(Number.parseInt(req.query.offset, 10) || 0, 0);

            const rows = await all(`
                SELECT id, method, endpoint, status_code, response_time_ms, ip_address, created_at
                FROM http_logs
                ORDER BY id DESC
                LIMIT ? OFFSET ?
            `, [limit, offset]);

            res.json({ data: rows, limit, offset });
        } catch (error) {
            console.error('[ADMIN HTTP LOG ERROR]', error.message);
            res.status(500).json({ message: 'Gagal mengambil HTTP logs' });
        }
    });

    return router;
}

module.exports = createMonitoringRouter;
