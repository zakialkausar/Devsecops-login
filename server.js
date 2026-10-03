const express = require("express");
const session = require("express-session");
const bcrypt = require("bcrypt");
const sqlite3 = require("sqlite3").verbose();

const app = express();
const PORT = 3000;

// Database
const db = new sqlite3.Database("./database/users.db");

// Middleware
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Security headers
app.disable("x-powered-by");

app.use((req, res, next) => {
    res.setHeader(
        "Content-Security-Policy",
        "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:;"
    );

    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");

    next();
});

// Session
app.use(
    session({
        secret: process.env.SESSION_SECRET,
        resave: false,
        saveUninitialized: false,
        cookie: {
            httpOnly: true,
            secure: false,
            sameSite: "lax",
            maxAge: 1000 * 60 * 30
        }
    })
);

// Static files
app.use(express.static("public"));

// Membuat tabel users
db.run(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password TEXT NOT NULL
    )
`);

// Halaman utama
app.get("/", (req, res) => {
    res.redirect("/login.html");
});

// Registrasi
app.post("/register", async (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.send("Username dan password wajib diisi.");
    }

    try {
        const hashedPassword = await bcrypt.hash(password, 12);

        db.run(
            "INSERT INTO users (username, password) VALUES (?, ?)",
            [username, hashedPassword],
            function (err) {
                if (err) {
                    return res.send("Username sudah digunakan.");
                }

                res.redirect("/login.html");
            }
        );
    } catch (error) {
        res.status(500).send("Terjadi kesalahan server.");
    }
});

// Login
app.post("/login", (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.send("Username dan password wajib diisi.");
    }

    db.get(
        "SELECT * FROM users WHERE username = ?",
        [username],
        async (err, user) => {
            if (err) {
                return res.status(500).send("Terjadi kesalahan database.");
            }

            if (!user) {
                return res.send("Username atau password salah.");
            }

            const passwordMatch = await bcrypt.compare(
                password,
                user.password
            );

            if (!passwordMatch) {
                return res.send("Username atau password salah.");
            }

            req.session.userId = user.id;
            req.session.username = user.username;

            res.redirect("/dashboard.html");
        }
    );
});

// Memeriksa session
app.get("/api/session", (req, res) => {
    if (!req.session.userId) {
        return res.status(401).json({
            authenticated: false
        });
    }

    res.json({
        authenticated: true,
        username: req.session.username
    });
});

// Logout
app.get("/logout", (req, res) => {
    req.session.destroy(() => {
        res.redirect("/login.html");
    });
});

app.listen(PORT, () => {
    console.log(`Server berjalan di http://localhost:${PORT}`);
});