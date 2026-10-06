process.env.JWT_SECRET = 'test-secret';

const request = require('supertest');
const app = require('./server');

describe('Secure Web Application API', () => {

    test('Register user berhasil', async () => {
        const response = await request(app)
            .post('/register')
            .send({
                username: 'testuser_register',
                password: 'Password123!'
            });

        expect(response.statusCode).toBe(201);
        expect(response.body.message).toBe('User berhasil didaftarkan');
    });

    test('Login dengan username yang tidak terdaftar ditolak', async () => {
        const response = await request(app)
            .post('/login')
            .send({
                username: 'user_tidak_ada',
                password: 'Password123!'
            });

        expect(response.statusCode).toBe(401);
        expect(response.body.message).toBe('Kredensial salah');
    });

    test('Register dan login dengan password yang benar berhasil', async () => {
        const username = 'testuser_login';

        await request(app)
            .post('/register')
            .send({
                username,
                password: 'Password123!'
            });

        const response = await request(app)
            .post('/login')
            .send({
                username,
                password: 'Password123!'
            });

        expect(response.statusCode).toBe(200);
        expect(response.body.message).toBe('Login berhasil');

        expect(response.headers['set-cookie']).toBeDefined();
        expect(response.headers['set-cookie'][0]).toContain('token=');
        expect(response.headers['set-cookie'][0]).toContain('HttpOnly');
    });

    test('Login dengan password yang salah ditolak', async () => {
        const username = 'testuser_wrong_password';

        await request(app)
            .post('/register')
            .send({
                username,
                password: 'Password123!'
            });

        const response = await request(app)
            .post('/login')
            .send({
                username,
                password: 'PasswordSalah!'
            });

        expect(response.statusCode).toBe(401);
        expect(response.body.message).toBe('Kredensial salah');
    });

    test('Register beberapa user berhasil', async () => {
        const users = [
            {
                username: 'testuser_one',
                password: 'Password123!'
            },
            {
                username: 'testuser_two',
                password: 'Password456!'
            }
        ];

        for (const user of users) {
            const response = await request(app)
                .post('/register')
                .send(user);

            expect(response.statusCode).toBe(201);
        }
    });

    test('Endpoint yang tidak tersedia menghasilkan 404', async () => {
        const response = await request(app)
            .get('/endpoint-tidak-tersedia');

        expect(response.statusCode).toBe(404);
    });
});