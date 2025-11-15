require("dotenv").config();
const crypto = require("crypto");
const bcrypt = require("bcrypt");
const db = require("../config/db");

const SALT_ROUNDS = 10;

exports.resetPassword = async (req, res) => {
  try {
    console.log("=== [DEBUG] BODY DARI FRONTEND ===");
    console.log(req.body);

    const { id, token, password, confirmPassword } = req.body;

    

    // 🧩 validasi input dasar
    if (!id || !token || !password) {
      console.log("❌ Data tidak lengkap:", { id, token, password });
      return res.status(400).json({ message: "Semua field wajib diisi." });
    }

    // 🔐 validasi konfirmasi password (opsional, kalau frontend kirim)
    if (confirmPassword && password !== confirmPassword) {
      console.log("❌ Konfirmasi password tidak cocok");
      return res.status(400).json({ message: "Konfirmasi password tidak cocok." });
    }
    
// ✅ VALIDASI PASSWORD YANG SESUAI DENGAN BACKEND (SIMBOL OPTIONAL)
const hasUpperCase = /[A-Z]/.test(password);
const hasLowerCase = /[a-z]/.test(password);
const hasNumbers = /\d/.test(password);

if (password.length < 8 || !hasUpperCase || !hasLowerCase || !hasNumbers) {
  console.log("❌ Password tidak memenuhi syarat keamanan");
  return res.status(400).json({
    message: "Password harus minimal 8 karakter, mengandung huruf besar, huruf kecil, dan angka. Simbol bersifat optional.",
  });
}
    // 🔑 hash token dari email (supaya sama dengan yang disimpan di DB)
    const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

    // 🧠 cari user berdasarkan id & token
    const [rows] = await db.execute(
      "SELECT * FROM users WHERE id = ? AND reset_password_token = ? LIMIT 1",
      [id, hashedToken]
    );
    const user = rows[0];

    if (!user) {
      console.log("❌ Token tidak valid untuk user ID:", id);
      return res.status(400).json({ message: "Token tidak valid." });
    }

    // ⏳ cek kadaluarsa token
    if (new Date(user.reset_password_expires) < new Date()) {
      console.log("❌ Token expired untuk user ID:", id);
      return res.status(400).json({ message: "Token sudah kadaluarsa." });
    }

    // 🔒 hash password baru
    const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

    // 💾 update password & hapus token reset
    await db.execute(
      "UPDATE users SET password = ?, reset_password_token = NULL, reset_password_expires = NULL WHERE id = ?",
      [hashedPassword, id]
    );

    console.log("✅ Password berhasil diperbarui untuk user ID:", id);
    return res.json({ message: "Password berhasil diperbarui!" });
  } catch (err) {
    console.error("❌ Error resetPassword:", err);
    return res
      .status(500)
      .json({ message: "Terjadi kesalahan server.", error: err.message });
  }
};
