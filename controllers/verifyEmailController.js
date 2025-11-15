const crypto = require("crypto");
const db = require("../config/db");

exports.verifyEmail = async (req, res) => {
  try {
    const { id, token } = req.query;

    if (!id || !token) {
      return res.status(400).json({ message: "Data tidak lengkap." });
    }

    const [rows] = await db.execute(
      "SELECT * FROM users WHERE id = ? AND verify_token = ? LIMIT 1",
      [id, token]
    );

    const user = rows[0];
    if (!user) {
      return res.status(400).json({ message: "Token tidak valid." });
    }

    await db.execute(
      "UPDATE users SET is_verified = 1, verify_token = NULL WHERE id = ?",
      [id]
    );

    res.send(`
      <h2>✅ Akun kamu berhasil diverifikasi!</h2>
      <p>Kamu bisa menutup halaman ini dan login sekarang.</p>
    `);
  } catch (err) {
    console.error("Error verifyEmail:", err);
    res.status(500).json({ message: "Terjadi kesalahan server." });
  }
};
