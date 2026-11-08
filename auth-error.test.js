process.env.JWT_SECRET = 'test-secret';
process.env.DB_PATH = ':memory:';

const request = require('supertest');

describe('Authentication Middleware - Error Handling', () => {
    afterEach(() => {
        jest.resetModules();
        jest.dontMock('./db');
    });

    test('Mengembalikan HTTP 500 ketika database mengalami error', async () => {
        jest.doMock('./db', () => ({
            ready: Promise.resolve(),
            run: jest.fn().mockResolvedValue({ lastID: 1, changes: 1 }),
            get: jest.fn().mockRejectedValue(
                new Error('Simulated database failure')
            ),
            all: jest.fn().mockResolvedValue([])
        }));

        const app = require('./server');

        const jwt = require('jsonwebtoken');
        const token = jwt.sign(
            { username: 'auth_error_test' },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        const response = await request(app)
            .get('/api/session')
            .set('Cookie', `token=${token}`);

        expect(response.statusCode).toBe(500);
        expect(response.body.message).toBe(
            'Terjadi kesalahan pada server'
        );
    });

    test('Register mengembalikan HTTP 500 ketika query database gagal', async () => {
        jest.doMock('./db', () => ({
            ready: Promise.resolve(),
            run: jest.fn().mockResolvedValue({ lastID: 1, changes: 1 }),
            get: jest.fn().mockRejectedValue(
                new Error('Simulated register database failure')
            ),
            all: jest.fn().mockResolvedValue([])
        }));

        const app = require('./server');
        const csrfResponse = await request(app).get('/api/csrf');

        const response = await request(app)
            .post('/register')
            .set('Cookie', csrfResponse.headers['set-cookie'][0])
            .send({
                username: 'register_error_test',
                password: 'Password123!',
                csrfToken: csrfResponse.body.csrfToken
            });

        expect(response.statusCode).toBe(500);
        expect(response.body.message).toBe(
            'Terjadi kesalahan pada server'
        );
    });

    test('Register menangani SQLITE_CONSTRAINT saat INSERT', async () => {
        jest.doMock('./db', () => ({
            ready: Promise.resolve(),
            run: jest.fn()
                .mockRejectedValue(
                    Object.assign(
                        new Error('Simulated constraint failure'),
                        { code: 'SQLITE_CONSTRAINT' }
                    )
                ),
            get: jest.fn().mockResolvedValue(null),
            all: jest.fn().mockResolvedValue([])
        }));

        const app = require('./server');
        const csrfResponse = await request(app).get('/api/csrf');

        const response = await request(app)
            .post('/register')
            .set('Cookie', csrfResponse.headers['set-cookie'][0])
            .send({
                username: 'register_constraint_test',
                password: 'Password123!',
                csrfToken: csrfResponse.body.csrfToken
            });

        expect(response.statusCode).toBe(409);
        expect(response.body.message).toBe('Username sudah digunakan');
    });
    test('Logout mengembalikan HTTP 500 ketika denylist database gagal', async () => {
        jest.doMock('./db', () => ({
            ready: Promise.resolve(),
            run: jest.fn().mockRejectedValue(
                new Error('Simulated logout database failure')
            ),
            get: jest.fn().mockResolvedValue({
                id: 1,
                username: 'logout_error_test'
            }),
            all: jest.fn().mockResolvedValue([])
        }));

        const app = require('./server');

        const jwt = require('jsonwebtoken');
        const token = jwt.sign(
            { username: 'logout_error_test' },
            process.env.JWT_SECRET,
            { expiresIn: '1h' }
        );

        const response = await request(app)
            .get('/logout')
            .set('Cookie', `token=${token}`);

        expect(response.statusCode).toBe(500);
        expect(response.body.message).toBe(
            'Terjadi kesalahan pada server'
        );
    });
});
