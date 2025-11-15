require('dotenv').config();
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const nodemailer = require('nodemailer');
const db = require('../config/db'); // koneksi mysql2/promise

const SALT_ROUNDS = 10;
const TOKEN_EXPIRATION_HOURS = 1;

// === Konfigurasi Nodemailer ===
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: Number(process.env.SMTP_PORT) === 465,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

// ==============================
// 💌 LUPA PASSWORD
// ==============================


exports.forgotPassword = async (req, res) => {
  try {
    console.log("BODY DARI FRONTEND:", req.body);
    const { email } = req.body;
    if (!email) return res.status(400).json({ message: 'Email wajib diisi.' });

    // cari user berdasarkan email di tabel users
    const [rows] = await db.execute('SELECT * FROM users WHERE email = ? LIMIT 1', [email]);
    const user = rows[0];
    if (!user) {
      return res.json({ message: 'Jika email terdaftar, link reset telah dikirim.' });
    }

    const token = crypto.randomBytes(32).toString('hex');
    const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
    const expires = new Date(Date.now() + TOKEN_EXPIRATION_HOURS * 60 * 60 * 1000);

    // update kolom token & waktu kadaluarsa
    await db.execute(
      'UPDATE users SET reset_password_token = ?, reset_password_expires = ? WHERE id = ?',
      [hashedToken, expires, user.id]
    );

    const resetUrl = `${process.env.APP_BASE_URL}/reset-password?token=${token}&id=${user.id}`;

    // kirim email
    await transporter.sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: user.email,
      subject: 'Reset Password Portal Artikel',
      html: `
        <p>Halo ${user.username},</p>
        <p>Kamu meminta reset password. Klik link berikut (berlaku 1 jam):</p>
        <p><a href="${resetUrl}">${resetUrl}</a></p>
      `,
    });

    return res.json({ message: 'Jika email terdaftar, link reset telah dikirim.' });
  } catch (err) {
    console.error('Error forgotPassword:', err);
    return res.status(500).json({ message: 'Terjadi kesalahan server.', error: err.message });
  }
};

