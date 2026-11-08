process.env.JWT_SECRET = 'test-secret';
process.env.DB_PATH = ':memory:';

const request = require('supertest');
const app = require('./server');
const database = require('./db');

describe('Secure Web Application API', () => {
  afterAll(async () => {
      await database.ready;

      await new Promise((resolve, reject) => {
          database.db.close(error => {
              if (error) return reject(error);
              resolve();
          });
      });
  });
  async function getCsrfToken() {
      const response = await request(app)
          .get('/api/csrf');

      expect(response.statusCode).toBe(200);
      expect(response.body.csrfToken).toBeDefined();

      return {
          token: response.body.csrfToken,
          cookie: response.headers['set-cookie'][0]
      };
  }

  test('Register user berhasil', async () => {
      const csrf = await getCsrfToken();

      const response = await request(app)
          .post('/register')
          .set('Cookie', csrf.cookie)
          .send({
              username: 'testuser',
              password: 'Password123!',
              csrfToken: csrf.token
          });

      expect(response.statusCode).toBe(201);
      expect(response.body.message).toBe(
          'User berhasil didaftarkan'
      );
  });

  test('Login dengan username yang tidak terdaftar ditolak', async () => {
      const csrf = await getCsrfToken();

      const response = await request(app)
          .post('/login')
          .set('Cookie', csrf.cookie)
          .send({
              username: 'tidakada',
              password: 'Password123!',
              csrfToken: csrf.token
          });

      expect(response.statusCode).toBe(401);
      expect(response.body.message).toBe('Kredensial salah');
  });

  test('Register dan login dengan password yang benar berhasil', async () => {
      const username = 'testuser_login';

      let csrf = await getCsrfToken();

      await request(app)
          .post('/register')
          .set('Cookie', csrf.cookie)
          .send({
              username,
              password: 'Password123!',
              csrfToken: csrf.token
          });

      csrf = await getCsrfToken();

      const response = await request(app)
          .post('/login')
          .set('Cookie', csrf.cookie)
          .send({
              username,
              password: 'Password123!',
              csrfToken: csrf.token
          });

      expect(response.statusCode).toBe(200);
      expect(response.body.message).toBe('Login berhasil');
      expect(response.headers['set-cookie']).toBeDefined();
  });

  test('Login dengan password yang salah ditolak', async () => {
      const username = 'testuser_wrong_password';

      let csrf = await getCsrfToken();

      await request(app)
          .post('/register')
          .set('Cookie', csrf.cookie)
          .send({
              username,
              password: 'Password123!',
              csrfToken: csrf.token
          });

      csrf = await getCsrfToken();

      const response = await request(app)
          .post('/login')
          .set('Cookie', csrf.cookie)
          .send({
              username,
              password: 'PasswordSalah!',
              csrfToken: csrf.token
          });

      expect(response.statusCode).toBe(401);
      expect(response.body.message).toBe('Kredensial salah');
  });

  test('Register beberapa user berhasil', async () => {
      const users = [
          'testuser_multi_1',
          'testuser_multi_2',
          'testuser_multi_3'
      ];

      for (const username of users) {
          const csrf = await getCsrfToken();

          const response = await request(app)
              .post('/register')
              .set('Cookie', csrf.cookie)
              .send({
                  username,
                  password: 'Password123!',
                  csrfToken: csrf.token
              });

          expect(response.statusCode).toBe(201);
      }
  });

  test('Endpoint yang tidak tersedia menghasilkan 404', async () => {
      const response = await request(app)
          .get('/endpoint-tidak-ada');

      expect(response.statusCode).toBe(404);
  });

  test('Register tanpa username atau password ditolak', async () => {
      const csrf = await getCsrfToken();

      const response = await request(app)
          .post('/register')
          .set('Cookie', csrf.cookie)
          .send({
              username: '',
              password: '',
              csrfToken: csrf.token
          });

      expect(response.statusCode).toBe(400);
      expect(response.body.message).toBe(
          'Username dan password wajib diisi'
      );
  });

  test('Register dengan username yang sudah digunakan ditolak', async () => {
      const username = 'testuser_duplicate';

      let csrf = await getCsrfToken();

      await request(app)
          .post('/register')
          .set('Cookie', csrf.cookie)
          .send({
              username,
              password: 'Password123!',
              csrfToken: csrf.token
          });

      csrf = await getCsrfToken();

      const response = await request(app)
          .post('/register')
          .set('Cookie', csrf.cookie)
          .send({
              username,
              password: 'Password123!',
              csrfToken: csrf.token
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

      let csrf = await getCsrfToken();

      await request(app)
          .post('/register')
          .set('Cookie', csrf.cookie)
          .send({
              username,
              password: 'Password123!',
              csrfToken: csrf.token
          });

      csrf = await getCsrfToken();

      const loginResponse = await request(app)
          .post('/login')
          .set('Cookie', csrf.cookie)
          .send({
              username,
              password: 'Password123!',
              csrfToken: csrf.token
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
