process.env.JWT_SECRET = 'test-secret';
process.env.DB_PATH = ':memory:';

const request = require('supertest');
const bcrypt = require('bcrypt');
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
    async function getAuthCookie(username, role) {
      const password = 'AdminPassword123!';
      const passwordHash = await bcrypt.hash(password, 12);

      await database.run(
          `INSERT OR IGNORE INTO users
           (username, password, role)
           VALUES (?, ?, ?)`,
          [username, passwordHash, role]
      );

      const csrf = await getCsrfToken();

      const loginResponse = await request(app)
          .post('/login')
          .set('Cookie', csrf.cookie)
          .send({
              username,
              password,
              csrfToken: csrf.token
          });

      expect(loginResponse.statusCode).toBe(200);

      return loginResponse.headers['set-cookie'][0];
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

  test('Login tanpa token CSRF ditolak', async () => {
      const response = await request(app)
          .post('/login')
          .send({
              username: 'testuser_csrf',
              password: 'Password123!'
          });

      expect(response.statusCode).toBe(403);
      expect(response.body.message).toBe('CSRF token tidak valid');
  });
  test('Login menolak username dan password dengan tipe data bukan string', async () => {
      const csrf = await getCsrfToken();

      const invalidInputs = [
          {
              username: 12345,
              password: 'Password123!'
          },
          {
              username: 'testuser_type',
              password: 12345678
          }
      ];

      for (const input of invalidInputs) {
          const response = await request(app)
              .post('/login')
              .set('Cookie', csrf.cookie)
              .send({
                  ...input,
                  csrfToken: csrf.token
              });

          expect(response.statusCode).toBe(401);
          expect(response.body.message).toBe('Kredensial salah');
      }
  });

  test('Login menolak username dan password di luar batas panjang', async () => {
      const csrf = await getCsrfToken();

      const invalidInputs = [
          {
              username: 'ab',
              password: 'Password123!'
          },
          {
              username: 'u'.repeat(31),
              password: 'Password123!'
          },
          {
              username: 'testuser_length',
              password: 'Short1!'
          },
          {
              username: 'testuser_length',
              password: 'P'.repeat(73)
          }
      ];

      for (const input of invalidInputs) {
          const response = await request(app)
              .post('/login')
              .set('Cookie', csrf.cookie)
              .send({
                  ...input,
                  csrfToken: csrf.token
              });

          expect(response.statusCode).toBe(401);
          expect(response.body.message).toBe('Kredensial salah');
      }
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

  test('Register menolak username dan password dengan tipe data bukan string', async () => {
      const csrf = await getCsrfToken();

      const invalidInputs = [
          {
              username: 12345,
              password: 'Password123!'
          },
          {
              username: 'register_type',
              password: 12345678
          },
          {
              username: '   ',
              password: 'Password123!'
          }
      ];

      for (const input of invalidInputs) {
          const response = await request(app)
              .post('/register')
              .set('Cookie', csrf.cookie)
              .send({
                  ...input,
                  csrfToken: csrf.token
              });

          expect(response.statusCode).toBe(400);
          expect(response.body.message).toBe(
              'Username dan password wajib diisi'
          );
      }
  });
  test('Register menolak username dan password di luar batas panjang', async () => {
      const csrf = await getCsrfToken();

      const invalidInputs = [
          {
              username: 'ab',
              password: 'Password123!'
          },
          {
              username: 'u'.repeat(31),
              password: 'Password123!'
          },
          {
              username: 'register_short',
              password: 'Short1!'
          },
          {
              username: 'register_long',
              password: 'P'.repeat(73)
          }
      ];

      for (const input of invalidInputs) {
          const response = await request(app)
              .post('/register')
              .set('Cookie', csrf.cookie)
              .send({
                  ...input,
                  csrfToken: csrf.token
              });

          expect(response.statusCode).toBe(400);
      }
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

  test('Session dengan pengguna yang sudah tidak ada ditolak', async () => {
      const jwt = require('jsonwebtoken');

      const token = jwt.sign(
          { username: 'user_tidak_terdaftar' },
          process.env.JWT_SECRET,
          { expiresIn: '1h' }
      );

      const response = await request(app)
          .get('/api/session')
          .set('Cookie', `token=${token}`);

      expect(response.statusCode).toBe(401);
      expect(response.body.message).toBe('Session tidak valid');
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


  test('Logout tetap berhasil dengan token tidak valid', async () => {
      const response = await request(app)
          .get('/logout')
          .set('Cookie', 'token=token-tidak-valid');

      expect(response.statusCode).toBe(302);
      expect(response.headers.location).toBe('/login.html');
      expect(response.headers['set-cookie']).toBeDefined();
  });
  test('Token lama ditolak setelah logout', async () => {
      const username = 'testuser_denylist';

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

      expect(loginResponse.statusCode).toBe(200);

      const oldTokenCookie = loginResponse.headers['set-cookie']
          .find(cookie => cookie.startsWith('token='))
          .split(';')[0];

      const logoutResponse = await request(app)
          .get('/logout')
          .set('Cookie', oldTokenCookie);

      expect(logoutResponse.statusCode).toBe(302);

      const replayResponse = await request(app)
          .get('/api/session')
          .set('Cookie', oldTokenCookie);

      expect(replayResponse.statusCode).toBe(401);
      expect(replayResponse.body.message).toBe(
          'Session sudah tidak valid'
      );
  });


  test('Halaman admin hanya dapat diakses administrator', async () => {
      const adminCookie = await getAuthCookie(
          'admin_page_test',
          'admin'
      );

      const adminResponse = await request(app)
          .get('/admin.html')
          .set('Cookie', adminCookie);

      expect(adminResponse.statusCode).toBe(200);

      const userCookie = await getAuthCookie(
          'user_page_test',
          'user'
      );

      const userResponse = await request(app)
          .get('/admin.html')
          .set('Cookie', userCookie);

      expect(userResponse.statusCode).toBe(302);
      expect(userResponse.headers.location).toBe('/dashboard.html');
  });
  test('Halaman utama mengarahkan ke login', async () => {
      const response = await request(app)
          .get('/');

      expect(response.statusCode).toBe(302);
      expect(response.headers.location).toBe('/login.html');
  });
  test('Endpoint monitoring menolak akses tanpa autentikasi', async () => {
      const endpoints = [
          '/api/admin/stats',
          '/api/admin/activity',
          '/api/admin/security-events',
          '/api/admin/http-logs'
      ];

      for (const endpoint of endpoints) {
          const response = await request(app).get(endpoint);

          expect(response.statusCode).toBe(401);
      }
  });

  test('Endpoint monitoring menolak akses user biasa', async () => {
      const cookie = await getAuthCookie(
          'monitoring_test_user',
          'user'
      );

      const endpoints = [
          '/api/admin/stats',
          '/api/admin/activity',
          '/api/admin/security-events',
          '/api/admin/http-logs'
      ];

      for (const endpoint of endpoints) {
          const response = await request(app)
              .get(endpoint)
              .set('Cookie', cookie);

          expect(response.statusCode).toBe(403);
          expect(response.body.message).toBe(
              'Akses ditolak. Khusus administrator.'
          );
      }
  });

  test('Administrator berhasil mengakses seluruh endpoint monitoring', async () => {
      const cookie = await getAuthCookie(
          'monitoring_test_admin',
          'admin'
      );

      const admin = await database.get(
          'SELECT id FROM users WHERE username = ?',
          ['monitoring_test_admin']
      );

      await database.run(
          `INSERT INTO activity_logs
           (user_id, username, activity, ip_address)
           VALUES (?, ?, ?, ?)`,
          [admin.id, 'monitoring_test_admin', 'LOGIN', '127.0.0.1']
      );

      await database.run(
          `INSERT INTO security_events
           (user_id, username, event_type, description, ip_address)
           VALUES (?, ?, ?, ?, ?)`,
          [
              admin.id,
              'monitoring_test_admin',
              'LOGIN_FAILURE',
              'Pengujian security event',
              '127.0.0.1'
          ]
      );

      await database.run(
          `INSERT INTO http_logs
           (method, endpoint, status_code, response_time_ms, ip_address)
           VALUES (?, ?, ?, ?, ?)`,
          ['GET', '/test-monitoring', 200, 25, '127.0.0.1']
      );

      const stats = await request(app)
          .get('/api/admin/stats')
          .set('Cookie', cookie);

      expect(stats.statusCode).toBe(200);
      expect(stats.body.total_users).toBeGreaterThan(0);
      expect(stats.body.total_admins).toBeGreaterThan(0);
      expect(stats.body.total_activities).toBeGreaterThan(0);
      expect(stats.body.successful_logins).toBeGreaterThan(0);
      expect(stats.body.failed_logins).toBeGreaterThan(0);
      expect(stats.body.total_requests).toBeGreaterThan(0);

      const adminCheck = await request(app)
          .get('/api/admin/check')
          .set('Cookie', cookie);

      expect(adminCheck.statusCode).toBe(200);
      expect(adminCheck.body.message).toBe(
          'Akses administrator berhasil'
      );
      expect(adminCheck.body.username).toBe(
          'monitoring_test_admin'
      );
      expect(adminCheck.body.role).toBe('admin');

      const endpoints = [
          '/api/admin/activity?limit=10&offset=0',
          '/api/admin/security-events?limit=10&offset=0',
          '/api/admin/http-logs?limit=10&offset=0'
      ];

      for (const endpoint of endpoints) {
          const response = await request(app)
              .get(endpoint)
              .set('Cookie', cookie);

          expect(response.statusCode).toBe(200);
          expect(Array.isArray(response.body.data)).toBe(true);
          expect(response.body.limit).toBe(10);
          expect(response.body.offset).toBe(0);
          expect(response.body.data.length).toBeGreaterThan(0);
      }
  });

});









