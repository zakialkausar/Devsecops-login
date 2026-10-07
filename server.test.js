process.env.JWT_SECRET = 'test-secret';

const request = require('supertest');
const app = require('./server');

describe('Secure Web Application API', () => {

    // TEST LAMA DI SINI
    test('Register user berhasil', async () => {
        // ...
    });

    test('Login dengan username yang tidak terdaftar ditolak', async () => {
        // ...
    });

    // dan seterusnya...


    // TEST TAMBAHAN JUGA HARUS DI DALAM describe
    test('Register tanpa username atau password ditolak', async () => {
        const response = await request(app)
            .post('/register')
            .send({
                username: '',
                password: ''
            });

        expect(response.statusCode).toBe(400);
        expect(response.body.message).toBe(
            'Username dan password wajib diisi'
        );
    });

    test('Register dengan username yang sudah digunakan ditolak', async () => {
        const username = 'testuser_duplicate';

        await request(app)
            .post('/register')
            .send({
                username,
                password: 'Password123!'
            });

        const response = await request(app)
            .post('/register')
            .send({
                username,
                password: 'Password123!'
            });

        expect(response.statusCode).toBe(409);
        expect(response.body.message).toBe(
            'Username sudah digunakan'
        );
    });

    test('Session tanpa cookie ditolak', async () => {
        const response = await request(app)
            .get('/api/session');

        expect(response.statusCode).toBe(401);
        expect(response.body.message).toBe('Belum login');
    });

    test('Session dengan token valid berhasil', async () => {
        const username = 'testuser_session';

        await request(app)
            .post('/register')
            .send({
                username,
                password: 'Password123!'
            });

        const loginResponse = await request(app)
            .post('/login')
            .send({
                username,
                password: 'Password123!'
            });

        const cookie = loginResponse.headers['set-cookie'][0];

        const response = await request(app)
            .get('/api/session')
            .set('Cookie', cookie);

        expect(response.statusCode).toBe(200);
        expect(response.body.username).toBe(username);
    });

    test('Session dengan token tidak valid ditolak', async () => {
        const response = await request(app)
            .get('/api/session')
            .set('Cookie', 'token=token-tidak-valid');

        expect(response.statusCode).toBe(401);
        expect(response.body.message).toBe('Session tidak valid');
    });

    test('Logout menghapus cookie dan mengarahkan ke login', async () => {
        const response = await request(app)
            .get('/logout');

        expect(response.statusCode).toBe(302);
        expect(response.headers.location).toBe('/login.html');
        expect(response.headers['set-cookie']).toBeDefined();
    });

    test('Halaman utama mengarahkan ke login', async () => {
        const response = await request(app)
            .get('/');

        expect(response.statusCode).toBe(302);
        expect(response.headers.location).toBe('/login.html');
    });

});