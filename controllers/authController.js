const db = require('../config/db');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

// REGISTER
const register = async (req, res) => {
  const { username, email, password, confirmPassword } = req.body;



  // 🛡 Validasi input kosong
  if (!username || !email || !password || !confirmPassword) {
    return res.status(400).json({ error: 'Semua field wajib diisi' });
  }

    if (password !== confirmPassword) {
    return res.status(400).json({ error: 'Password dan konfirmasi tidak cocok' });
  }


 // 🛡 Validasi kekuatan password (FLEXIBLE - simbol optional)
  const hasUpperCase = /[A-Z]/.test(password);
  const hasLowerCase = /[a-z]/.test(password);
  const hasNumbers = /\d/.test(password);

  if (password.length < 8 || !hasUpperCase || !hasLowerCase || !hasNumbers) {
    return res.status(400).json({
      error: "Password harus minimal 8 karakter, mengandung huruf besar, huruf kecil, dan angka. Simbol bersifat optional.",
    });
  }

  try {
    // 🔍 Cek apakah email sudah dipakai
    const [existing] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'Email sudah digunakan' });
    }

    
    // 🔍 Cek apakah username sudah dipakai
const [existingUsername] = await db.query('SELECT id FROM users WHERE username = ?', [username]);
if (existingUsername.length > 0) {
  return res.status(409).json({ error: 'Username sudah digunakan' });
}
    

    const hashed = await bcrypt.hash(password, 10);

    const [result] = await db.query(
      'INSERT INTO users (username, email, password) VALUES (?, ?, ?)',
      [username, email, hashed]
    );

    

    // ✅ Generate token
    const token = jwt.sign(
      {
        id: result.insertId,
        username,
        email,
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE }
    );

    return res.status(201).json({
      message: 'User berhasil terdaftar',
      token,
    });

  } catch (err) {
    console.error('[REGISTER ERROR]', err);
    return res.status(500).json({ error: 'Registrasi gagal, silakan coba lagi' });
  }
};

// LOGIN
const login = async (req, res) => {
  const { email, password } = req.body;

  // 🛡 Validasi input
  if (!email || !password) {
    return res.status(400).json({ error: 'Email dan password wajib diisi' });
  }

  try {
    const [users] = await db.query('SELECT * FROM users WHERE email = ?', [email]);
    const user = users[0];

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ error: 'Email atau password salah' });
    }

    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        email: user.email,
      },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRE }
    );

    return res.status(200).json({
      message: 'Login berhasil',
      token,
    });

  } catch (err) {
    console.error('[LOGIN ERROR]', err);
    return res.status(500).json({ error: 'Login gagal, coba lagi nanti' });
  }
};

module.exports = {
  register,
  login,
};
