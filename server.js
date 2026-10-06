require('dotenv').config();
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jwt-simple'); // atau 'jsonwebtoken'
const cookieParser = require('cookie-parser');
const cors = require('cors');
const helmet = require('helmet');

const app = express();

// 1. Amankan Header HTTP dengan Helmet
app.use(helmet());

// 2. Perbaiki CORS (Membatasi origin tertentu, bukan '*')
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Database dummy
const users = [];

// Route Register (Menggunakan Bcrypt, bukan Plaintext/MD5)
app.post('/register', async (req, res) => {
  const { username, password } = req.body;
  
  // Hash password dengan salt round 10
  const hashedPassword = await bcrypt.hash(password, 10);
  users.push({ username, password: hashedPassword });
  
  res.status(201).json({ message: 'User berhasil didaftarkan' });
});

// Route Login
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  const user = users.find(u => u.username === username);

  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({ message: 'Kredensial salah' });
  }

  // Gunakan JWT_SECRET dari environment variable
  const token = jwt.encode({ username: user.username }, process.env.JWT_SECRET);

  // Set Cookie dengan flag keamanan lengkap
  res.cookie('token', token, {
    httpOnly: true, // Mencegah akses via XSS
    secure: process.env.NODE_ENV === 'production', // Hanya HTTPS
    sameSite: 'strict', // Mencegah CSRF
    maxAge: 3600000 // 1 jam
  });

  res.json({ message: 'Login berhasil' });
});

if (require.main === module) {
    app.listen(3000, () => {
        console.log("Server berjalan di http://localhost:3000");
    });
}

module.exports = app;