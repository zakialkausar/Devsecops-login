
require('dotenv').config();

const express = require('express');
const crypto = require('node:crypto');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const helmet = require('helmet');
const path = require('node:path');

const database = require('./db');
const { run, get, all } = database;
const createMonitoringRouter = require('./monitoring-routes');

const app = express();

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET && process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET wajib diatur pada production.');
}

const SECRET = JWT_SECRET || 'development-secret';
const TOKEN_LIFETIME = 3600000;

// Security headers
// Security headers
app.use(
    helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'"],
                styleSrc: ["'self'"],
                fontSrc: ["'self'"],
                imgSrc: ["'self'", 'data:'],
                frameAncestors: ["'none'"],
                formAction: ["'self'"]
            }
        },

        crossOriginEmbedderPolicy: {
            policy: 'require-corp'
        }
    })
);

// Permissions Policy
app.use((req, res, next) => {
    res.setHeader(
        'Permissions-Policy',
        'camera=(), microphone=(), geolocation=()'
    );
    next();
});

// CORS
app.use(cors({
    origin: [
        'http://localhost:3000',
        'http://localhost:3001'
    ],
    credentials: true
}));

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Get client IP
function getClientIp(req) {
    return req.ip || req.socket.remoteAddress || 'unknown';
}

// Activity logging
async function logActivity(user, activity, ip) {
    try {
        await run(
            `INSERT INTO activity_logs
             (user_id, username, activity, ip_address)
             VALUES (?, ?, ?, ?)`,
            [user?.id || null, user?.username || null, activity, ip]
        );
    } catch (error) {
        console.error('[ACTIVITY LOG ERROR]', error.message);
    }
}

// Security event logging
async function logSecurityEvent(
    eventType,
    description,
    ip,
    username = null,
    userId = null
) {
    try {
        await run(
            `INSERT INTO security_events
             (user_id, username, event_type, description, ip_address)
             VALUES (?, ?, ?, ?, ?)`,
            [userId, username, eventType, description, ip]
        );
    } catch (error) {
        console.error('[SECURITY LOG ERROR]', error.message);
    }
}

// HTTP request monitoring.
// Tidak menyimpan body, cookie, token, atau query string.
app.use((req, res, next) => {
    const start = process.hrtime.bigint();

    res.on('finish', () => {
        const elapsed =
            Number(process.hrtime.bigint() - start) / 1e6;

        const endpoint = req.path;

        run(
            `INSERT INTO http_logs
             (method, endpoint, status_code, response_time_ms, ip_address)
             VALUES (?, ?, ?, ?, ?)`,
            [
                req.method,
                endpoint,
                res.statusCode,
                Number(elapsed.toFixed(2)),
                getClientIp(req)
            ]
        ).catch(error => {
            console.error('[HTTP LOG ERROR]', error.message);
        });
    });

    next();
});

// Root
app.get('/', (req, res) => {
    res.redirect('/login.html');
});

// Protected admin page
// Route ini harus berada sebelum express.static().
app.get(
    '/admin.html',
    authenticate,
    requireAdminPage,
    (req, res) => {
        res.sendFile(
            'admin.html',
            {
                root: path.join(__dirname, 'public')
            }
        );
    }
);

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// CSRF token
app.get('/api/csrf', (req, res) => {
    const token = crypto.randomBytes(32).toString('hex');

    res.cookie('csrfToken', token, {
        httpOnly: false,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: TOKEN_LIFETIME
    });

    res.status(200).json({ csrfToken: token });
});

// Register
app.post('/register', async (req, res) => {
    try {
        const { username, password, csrfToken } = req.body;
        const ip = getClientIp(req);

        if (!csrfToken || csrfToken !== req.cookies.csrfToken) {
            await logSecurityEvent(
                'CSRF_FAILURE',
                'Token CSRF tidak valid pada registrasi',
                ip,
                username || null
            );

            return res.status(403).json({
                message: 'CSRF token tidak valid'
            });
        }

        if (
    typeof username !== 'string' ||
    typeof password !== 'string' ||
    !username.trim() ||
    !password
) {
    return res.status(400).json({
        message: 'Username dan password wajib diisi'
    });
}

const normalizedUsername = username.trim();

if (normalizedUsername.length < 3 || normalizedUsername.length > 30) {
    return res.status(400).json({
        message: 'Username harus terdiri dari 3 sampai 30 karakter'
    });
}

if (password.length < 8 || password.length > 72) {
    return res.status(400).json({
        message: 'Password harus terdiri dari 8 sampai 72 karakter'
    });
}
        const existingUser = await get(
            'SELECT id FROM users WHERE username = ?',
            [normalizedUsername]
        );

        if (existingUser) {
            return res.status(409).json({
                message: 'Username sudah digunakan'
            });
        }

        const hashedPassword = await bcrypt.hash(password, 12);

        const result = await run(
            `INSERT INTO users (username, password, role)
             VALUES (?, ?, 'user')`,
            [normalizedUsername, hashedPassword]
        );

        await logActivity(
            {
                id: result.lastID,
                username: normalizedUsername
            },
            'REGISTER',
            ip
        );

        return res.status(201).json({
            message: 'User berhasil didaftarkan'
        });
    } catch (error) {
        if (error.code === 'SQLITE_CONSTRAINT') {
            return res.status(409).json({
                message: 'Username sudah digunakan'
            });
        }

        console.error('[REGISTER ERROR]', error.message);

        return res.status(500).json({
            message: 'Terjadi kesalahan pada server'
        });
    }
});

// Login
app.post('/login', async (req, res) => {
    try {
        const { username, password, csrfToken } = req.body;
        const ip = getClientIp(req);

        if (!csrfToken || csrfToken !== req.cookies.csrfToken) {
            await logSecurityEvent(
                'CSRF_FAILURE',
                'Token CSRF tidak valid pada login',
                ip,
                username || null
            );

            return res.status(403).json({
                message: 'CSRF token tidak valid'
            });
        }

        if (
    typeof username !== 'string' ||
    typeof password !== 'string'
) {
    return res.status(401).json({
        message: 'Kredensial salah'
    });
}

const normalizedUsername = username.trim();

if (
    normalizedUsername.length < 3 ||
    normalizedUsername.length > 30 ||
    password.length < 8 ||
    password.length > 72
) {
    return res.status(401).json({
        message: 'Kredensial salah'
    });
}
        const user = await get(
            `SELECT id, username, password, role
             FROM users
             WHERE username = ?`,
            [normalizedUsername]
        );

        const passwordValid = user
            ? await bcrypt.compare(password, user.password)
            : false;

        if (!user || !passwordValid) {
            await logSecurityEvent(
                'LOGIN_FAILURE',
                'Percobaan login menggunakan kredensial tidak valid',
                ip,
                normalizedUsername
            );

            return res.status(401).json({
                message: 'Kredensial salah'
            });
        }

        const token = jwt.sign(
            { username: user.username },
            SECRET,
            { expiresIn: '1h' }
        );

        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: TOKEN_LIFETIME
        });

        await logActivity(user, 'LOGIN', ip);

        return res.status(200).json({
            message: 'Login berhasil'
        });
    } catch (error) {
        console.error('[LOGIN ERROR]', error.message);

        return res.status(500).json({
            message: 'Terjadi kesalahan pada server'
        });
    }
});

// Handle unauthorized requests.
// Halaman HTML mendapatkan redirect, sedangkan API tetap mendapat JSON 401.
function handleUnauthorized(req, res, message) {
    if (req.path === '/admin.html') {
        return res.redirect('/login.html');
    }

    return res.status(401).json({
        message
    });
}

// Authentication middleware
async function authenticate(req, res, next) {
    const token = req.cookies.token;

    // Token tidak tersedia
    if (!token) {
        return handleUnauthorized(
            req,
            res,
            'Belum login'
        );
    }

    try {
        const decoded = jwt.verify(token, SECRET);
	const tokenHash = crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');

const revokedToken = await get(
    `SELECT token_hash
     FROM jwt_denylist
     WHERE token_hash = ?
       AND expires_at > ?`,
    [tokenHash, Math.floor(Date.now() / 1000)]
);

if (revokedToken) {
    return handleUnauthorized(
        req,
        res,
        'Session sudah tidak valid'
    );
}
        const user = await get(
            `SELECT id, username, role
             FROM users
             WHERE username = ?`,
            [decoded.username]
        );

        // Pengguna tidak ditemukan
        if (!user) {
            return handleUnauthorized(
                req,
                res,
                'Session tidak valid'
            );
        }

        req.user = user;

        next();
    } catch (error) {
        // JWT tidak valid atau kedaluwarsa
        if (
            error.name === 'JsonWebTokenError' ||
            error.name === 'TokenExpiredError'
        ) {
            return handleUnauthorized(
                req,
                res,
                'Session tidak valid'
            );
        }

        console.error('[AUTH ERROR]', error.message);

        return res.status(500).json({
            message: 'Terjadi kesalahan pada server'
        });
    }
}

// Authorization middleware untuk API administrator
function requireAdmin(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
        return res.status(403).json({
            message: 'Akses ditolak. Khusus administrator.'
        });
    }

    next();
}

// Authorization middleware khusus halaman admin
function requireAdminPage(req, res, next) {
    if (!req.user || req.user.role !== 'admin') {
        return res.redirect('/dashboard.html');
    }

    next();
}

// Admin monitoring routes
app.use(
    '/api/admin',
    createMonitoringRouter({
        authenticate,
        requireAdmin,
        get,
        all
    })
);

// Session API
app.get('/api/session', authenticate, (req, res) => {
    res.status(200).json({
        username: req.user.username,
        role: req.user.role
    });
});

// Admin authorization test endpoint
app.get(
    '/api/admin/check',
    authenticate,
    requireAdmin,
    (req, res) => {
        res.status(200).json({
            message: 'Akses administrator berhasil',
            username: req.user.username,
            role: req.user.role
        });
    }
);


// Logout
app.get('/logout', async (req, res) => {
    try {
        const token = req.cookies.token;

        if (token) {
            let decoded = null;

            try {
                decoded = jwt.verify(token, SECRET);
            } catch (error) {
                if (
                    error.name !== 'JsonWebTokenError' &&
                    error.name !== 'TokenExpiredError'
                ) {
                    throw error;
                }
            }

            if (decoded) {
                if (!decoded.exp) {
                    throw new Error(
                        'JWT tidak memiliki waktu kedaluwarsa'
                    );
                }

                const tokenHash = crypto
                    .createHash('sha256')
                    .update(token)
                    .digest('hex');

                // Simpan hash JWT ke denylist.
                await run(
                    `INSERT OR IGNORE INTO jwt_denylist
                     (token_hash, expires_at)
                     VALUES (?, ?)`,
                    [tokenHash, decoded.exp]
                );

                const user = await get(
                    'SELECT id, username FROM users WHERE username = ?',
                    [decoded.username]
                );

                if (user) {
                    await logActivity(
                        user,
                        'LOGOUT',
                        getClientIp(req)
                    );
                }
            }
        }

        res.clearCookie('token', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict'
        });

        res.clearCookie('csrfToken', {
            httpOnly: false,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict'
        });

        return res.redirect('/login.html');

    } catch (error) {
        console.error('[LOGOUT ERROR]', error.message);

        return res.status(500).json({
            message: 'Terjadi kesalahan pada server'
        });
    }
});

// Error handler
app.use((error, req, res, next) => {
    console.error('[SERVER ERROR]', error.message);

    if (res.headersSent) {
        return next(error);
    }

    res.status(500).json({
        message: 'Terjadi kesalahan pada server'
    });
});

// Start server
if (require.main === module) {
    database.ready
        .then(() => {
            const PORT = Number(process.env.PORT) || 3000;

            app.listen(PORT, () => {
                console.log(
                    `Server berjalan di http://localhost:${PORT}`
                );
            });
        })
        .catch(error => {
            console.error(
                'Gagal menginisialisasi database:',
                error
            );
            process.exit(1);
        });
}

module.exports = app;

