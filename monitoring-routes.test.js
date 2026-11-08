const express = require('express');
const request = require('supertest');

const createMonitoringRouter = require('./monitoring-routes');

describe('Monitoring Routes - Database Error Handling', () => {
    let app;

    const authenticate = (req, res, next) => next();
    const requireAdmin = (req, res, next) => next();

    beforeEach(() => {
        app = express();

        const router = createMonitoringRouter({
            authenticate,
            requireAdmin,
            get: jest.fn().mockRejectedValue(new Error('Database error')),
            all: jest.fn().mockRejectedValue(new Error('Database error'))
        });

        app.use('/api/admin', router);
    });

    test('Endpoint stats mengembalikan 500 ketika database error', async () => {
        const response = await request(app).get('/api/admin/stats');

        expect(response.statusCode).toBe(500);
        expect(response.body.message).toBe(
            'Gagal mengambil statistik monitoring'
        );
    });

    test('Endpoint activity mengembalikan 500 ketika database error', async () => {
        const response = await request(app).get('/api/admin/activity');

        expect(response.statusCode).toBe(500);
        expect(response.body.message).toBe(
            'Gagal mengambil aktivitas pengguna'
        );
    });

    test('Endpoint security-events mengembalikan 500 ketika database error', async () => {
        const response = await request(app).get('/api/admin/security-events');

        expect(response.statusCode).toBe(500);
        expect(response.body.message).toBe(
            'Gagal mengambil security events'
        );
    });

    test('Endpoint http-logs mengembalikan 500 ketika database error', async () => {
        const response = await request(app).get('/api/admin/http-logs');

        expect(response.statusCode).toBe(500);
        expect(response.body.message).toBe(
            'Gagal mengambil HTTP logs'
        );
    });
});
