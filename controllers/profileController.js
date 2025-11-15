// controllers/profileController.js
const db = require('../config/db');
const bcrypt = require('bcrypt');
const path = require('path');
const fs = require('fs');

// GET PROFILE - UPDATE UNTUK INCLUDE AVATAR
const getProfile = async (req, res) => {
  try {
    const userId = req.user.id;

    const [users] = await db.query(
      'SELECT id, username, email, is_verified, avatar FROM users WHERE id = ?',
      [userId]
    );

    const user = users[0];
    if (!user) {
      return res.status(404).json({ error: 'User tidak ditemukan' });
    }

    // ✅ Return data profile dengan avatar
    const profileData = {
      id: user.id,
      username: user.username,
      email: user.email,
      is_verified: user.is_verified,
      avatar: user.avatar ? `/api/${user.avatar}` : null
    };

    res.json(profileData);

  } catch (err) {
    console.error('[GET PROFILE ERROR]', err);
    return res.status(500).json({ error: 'Gagal mengambil profil' });
  }
};

// UPDATE PROFILE
const updateProfile = async (req, res) => {
  try {
    const userId = req.user.id;
    const { email, username } = req.body;

    // ✅ Validasi input
    if (!email && !username) {
      return res.status(400).json({ error: 'Username atau email harus diisi' });
    }

    // 🔍 Cek jika email sudah dipakai oleh user lain
    if (email) {
      const [existingEmail] = await db.query(
        'SELECT id FROM users WHERE email = ? AND id != ?',
        [email, userId]
      );
      if (existingEmail.length > 0) {
        return res.status(409).json({ error: 'Email sudah digunakan' });
      }
    }

    // 🔍 Cek jika username sudah dipakai oleh user lain
    if (username) {
      const [existingUsername] = await db.query(
        'SELECT id FROM users WHERE username = ? AND id != ?',
        [username, userId]
      );
      if (existingUsername.length > 0) {
        return res.status(409).json({ error: 'Username sudah digunakan' });
      }
    }

    // ✅ Update data user
    const updateFields = [];
    const updateValues = [];

    if (username !== undefined) {
      updateFields.push('username = ?');
      updateValues.push(username);
    }

    if (email !== undefined) {
      updateFields.push('email = ?');
      updateValues.push(email);
    }

    updateValues.push(userId);

    const query = `UPDATE users SET ${updateFields.join(', ')} WHERE id = ?`;
    await db.query(query, updateValues);

    // ✅ Ambil data user terbaru
    const [updatedUsers] = await db.query(
      'SELECT id, username, email, is_verified, avatar FROM users WHERE id = ?',
      [userId]
    );

    const updatedUser = updatedUsers[0];

    // ✅ Return response dengan avatar
    res.json({
      message: 'Profil berhasil diperbarui',
      user: {
        id: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        is_verified: updatedUser.is_verified,
        avatar: updatedUser.avatar ? `/api/${updatedUser.avatar}` : null
      }
    });

  } catch (err) {
    console.error('[UPDATE PROFILE ERROR]', err);
    return res.status(500).json({ error: 'Gagal update profil' });
  }
};

// CHANGE PASSWORD
const changePassword = async (req, res) => {
  try {
    const userId = req.user.id;
    const { currentPassword, newPassword, confirmPassword } = req.body;

    // 🛡 Validasi input
    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({ error: 'Semua field password wajib diisi' });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'Password baru dan konfirmasi tidak cocok' });
    }

    // ✅ VALIDASI PASSWORD YANG SESUAI DENGAN BACKEND (SIMBOL OPTIONAL)
    const hasUpperCase = /[A-Z]/.test(newPassword);
    const hasLowerCase = /[a-z]/.test(newPassword);
    const hasNumbers = /\d/.test(newPassword);

    if (newPassword.length < 8 || !hasUpperCase || !hasLowerCase || !hasNumbers) {
      return res.status(400).json({
        error: "Password harus minimal 8 karakter, mengandung huruf besar, huruf kecil, dan angka. Simbol bersifat optional."
      });
    }

    // 🔍 Ambil user dan cek password lama
    const [users] = await db.query('SELECT * FROM users WHERE id = ?', [userId]);
    const user = users[0];

    if (!user) {
      return res.status(404).json({ error: 'User tidak ditemukan' });
    }

    // 🔐 Verifikasi password lama
    const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
    
    if (!isCurrentPasswordValid) {
      return res.status(401).json({ error: 'Password lama salah' });
    }

    // 🔐 Hash password baru
    const hashedNewPassword = await bcrypt.hash(newPassword, 10);

    // 💾 Update password di database
    await db.query('UPDATE users SET password = ? WHERE id = ?', [hashedNewPassword, userId]);

    res.json({
      message: 'Password berhasil diubah'
    });

  } catch (err) {
    console.error('[CHANGE PASSWORD ERROR]', err);
    return res.status(500).json({ error: 'Gagal mengubah password' });
  }
};

// UPLOAD AVATAR// Di controller uploadAvatar - perbaiki bagian ini:
const uploadAvatar = async (req, res) => {
  try {
    const userId = req.user.id;
    
    if (!req.file) {
      return res.status(400).json({ error: 'Tidak ada file yang diupload' });
    }

    // Validasi file type
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    if (!allowedTypes.includes(req.file.mimetype)) {
      // Hapus file jika tidak valid
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({ error: 'Hanya file gambar (JPEG, PNG, GIF, WEBP) yang diizinkan' });
    }

    // Validasi file size (max 5MB)
    if (req.file.size > 5 * 1024 * 1024) {
      if (fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }
      return res.status(400).json({ error: 'Ukuran file maksimal 5MB' });
    }

    // Generate unique filename
    const fileExtension = path.extname(req.file.originalname);
    const fileName = `avatar_${userId}_${Date.now()}${fileExtension}`;
    
    // Create directory if not exists
    const uploadDir = path.join('uploads', 'avatars');
    if (!fs.existsSync(uploadDir)) {
      fs.mkdirSync(uploadDir, { recursive: true });
    }

    // Move file to permanent location
    const finalPath = path.join(uploadDir, fileName);
    
    // Pastikan file temp ada sebelum dipindahkan
    if (fs.existsSync(req.file.path)) {
      fs.renameSync(req.file.path, finalPath);
    } else {
      return res.status(500).json({ error: 'File temporary tidak ditemukan' });
    }

    // Hapus avatar lama jika ada
    const [users] = await db.query('SELECT avatar FROM users WHERE id = ?', [userId]);
    const oldAvatar = users[0]?.avatar;
    
    if (oldAvatar) {
      const oldAvatarPath = path.join(oldAvatar);
      if (fs.existsSync(oldAvatarPath)) {
        fs.unlinkSync(oldAvatarPath);
      }
    }

    // Update database dengan path relatif
    const avatarPath = `uploads/avatars/${fileName}`;
    await db.query('UPDATE users SET avatar = ? WHERE id = ?', [avatarPath, userId]);

    // Return avatar URL
    const avatarUrl = `/api/${avatarPath}`;

    res.json({
      message: 'Avatar berhasil diupload',
      avatar: avatarUrl
    });

  } catch (err) {
    console.error('[UPLOAD AVATAR ERROR]', err);
    
    // Hapus file jika error
    if (req.file && fs.existsSync(req.file.path)) {
      fs.unlinkSync(req.file.path);
    }
    
    return res.status(500).json({ error: 'Gagal upload avatar' });
  }
};

// GET AVATAR - FIXED PATH ISSUE
const getAvatar = async (req, res) => {
  try {
    const userId = req.params.userId;
    
    const [users] = await db.query('SELECT avatar FROM users WHERE id = ?', [userId]);
    const user = users[0];
    
    if (!user || !user.avatar) {
      return res.status(404).json({ error: 'Avatar tidak ditemukan' });
    }

    const avatarPath = path.join(user.avatar);
    
    if (!fs.existsSync(avatarPath)) {
      return res.status(404).json({ error: 'File avatar tidak ditemukan' });
    }

    res.sendFile(path.resolve(avatarPath));

  } catch (err) {
    console.error('[GET AVATAR ERROR]', err);
    return res.status(500).json({ error: 'Gagal mengambil avatar' });
  }
};

// ✅ EXPORT SEMUA FUNCTION
module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  uploadAvatar,
  getAvatar
};