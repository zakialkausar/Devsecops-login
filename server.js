require('dotenv').config();

const express = require('express');
const crypto = require('node:crypto');
const bcrypt = require('bcrypt');
const jwt = require('jwt-simple');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const helmet = require('helmet');
const path = require('node:path');

const app = express();

const JWT_SECRET = process.env.JWT_SECRET || 'development-secret';

// Security Headers + Content Security Policy
app.use(
    helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: ["'self'"],
                styleSrc: ["'self'"],
                fontSrc: ["'self'"],
                imgSrc: ["'self'", "data:"],
                frameAncestors: ["'none'"],
                formAction: ["'self'"]
            }
        }
    })
);

// CORS
app.use(cors({
    origin: 'http://localhost:3000',
    credentials: true
}));

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Database dummy
const users = [];

// Halaman utama
app.get('/', (req, res) => {
    res.redirect('/login.html');
});

// Static files
app.use(express.static(path.join(__dirname, 'public')));

// CSRF Token
app.get('/api/csrf', (req, res) => {
    const token = crypto.randomBytes(32).toString('hex');

    res.cookie('csrfToken', token, {
        httpOnly: false,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 3600000
    });

    res.status(200).json({
        csrfToken: token
    });
});

// Register
app.post('/register', async (req, res) => {
    const { username, password, csrfToken } = req.body;

    if (!csrfToken || csrfToken !== req.cookies.csrfToken) {
        return res.status(403).json({
            message: 'CSRF token tidak valid'
        });
    }

    if (!username || !password) {
        return res.status(400).json({
            message: 'Username dan password wajib diisi'
        });
    }

    const existingUser = users.some(
        user => user.username === username
    );

    if (existingUser) {
        return res.status(409).json({
            message: 'Username sudah digunakan'
        });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    users.push({
        username,
        password: hashedPassword
    });

    res.status(201).json({
        message: 'User berhasil didaftarkan'
    });
});

// Login
app.post('/login', async (req, res) => {
    const { username, password, csrfToken } = req.body;

    if (!csrfToken || csrfToken !== req.cookies.csrfToken) {
        return res.status(403).json({
            message: 'CSRF token tidak valid'
        });
    }

    const user = users.find(
        user => user.username === username
    );

    if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({
            message: 'Kredensial salah'
        });
    }

    const token = jwt.encode(
        { username: user.username },
        JWT_SECRET
    );

    res.cookie('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 3600000
    });

    res.status(200).json({
        message: 'Login berhasil'
    });
});

// Session API
app.get('/api/session', (req, res) => {
    const token = req.cookies.token;

    if (!token) {
        return res.status(401).json({
            message: 'Belum login'
        });
    }

    try {
        const decoded = jwt.decode(token, JWT_SECRET);

        const user = users.find(
            user => user.username === decoded.username
        );

        if (!user) {
            return res.status(401).json({
                message: 'Session tidak valid'
            });
        }

        res.status(200).json({
            username: user.username
        });
    } catch {
        res.status(401).json({
            message: 'Session tidak valid'
        });
    }
});

// Logout
app.get('/logout', (req, res) => {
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

    res.redirect('/login.html');
});

// Jalankan server jika file dijalankan langsung
if (require.main === module) {
    app.listen(3000, () => {
        console.log('Server berjalan di http://localhost:3000');
    });
}

module.exports = app;