const db = require('../config/db');
const formatId = require('../utils/idFormatter');

// ✅ Tambah koleksi
exports.createCollection = async (req, res) => {
  const { name } = req.body;
  const user_id = req.user.id;

  if (!name) {
    return res.status(400).json({ error: 'Nama koleksi wajib diisi' });
  }

  try {
    const [result] = await db.query(
      'INSERT INTO collections (user_id, name) VALUES (?, ?)',
      [user_id, name]
    );
    const id = formatId('C', result.insertId);
  res.status(201).json({ message: 'Koleksi berhasil dibuat' });

  } catch (err) {
    console.error('[CREATE COLLECTION ERROR]', err);
    res.status(500).json({ error: 'Gagal membuat koleksi' });
  }
};

// ✅ Ambil semua koleksi user
exports.getUserCollections = async (req, res) => {
  const user_id = req.user.id;

  try {
    const [rows] = await db.query('SELECT * FROM collections WHERE user_id = ?', [user_id]);
    const formatted = rows.map(item => ({
      ...item,
      id: formatId('C', item.id)
    }));
    res.status(200).json(formatted);
  } catch (err) {
    console.error('[GET COLLECTION ERROR]', err);
    res.status(500).json({ error: 'Gagal mengambil koleksi' });
  }
};

exports.getCollectionById = async (req, res) => {
  const id = parseInt(req.params.id.replace('C', ''));
  const user_id = req.user.id;

  try {
    const [rows] = await db.query(
      'SELECT * FROM collections WHERE id = ? AND user_id = ?',
      [id, user_id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Koleksi tidak ditemukan' });
    }

    const collection = rows[0];
    collection.id = formatId('C', collection.id);

    res.status(200).json(collection);
  } catch (err) {
    console.error('[GET COLLECTION BY ID ERROR]', err);
    res.status(500).json({ error: 'Gagal mengambil koleksi' });
  }
};


// ✅ Update nama koleksi
exports.updateCollection = async (req, res) => {
  const id = parseInt(req.params.id.replace('C', ''));
  const user_id = req.user.id;
  const { name } = req.body;

  if (!name) {
    return res.status(400).json({ error: 'Nama koleksi wajib diisi' });
  }

  try {
    const [result] = await db.query(
      'UPDATE collections SET name = ? WHERE id = ? AND user_id = ?',
      [name, id, user_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Koleksi tidak ditemukan atau bukan milik kamu' });
    }

    res.status(200).json({ message: 'Koleksi berhasil diperbarui' });
  } catch (err) {
    console.error('[UPDATE COLLECTION ERROR]', err);
    res.status(500).json({ error: 'Gagal memperbarui koleksi' });
  }
};

// ✅ Hapus koleksi
exports.deleteCollection = async (req, res) => {
  const id = parseInt(req.params.id.replace('C', ''));
  const user_id = req.user.id;

  try {
    const [result] = await db.query(
      'DELETE FROM collections WHERE id = ? AND user_id = ?',
      [id, user_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Koleksi tidak ditemukan atau bukan milik kamu' });
    }

    res.status(200).json({ message: 'Koleksi berhasil dihapus' });
  } catch (err) {
    console.error('[DELETE COLLECTION ERROR]', err);
    res.status(500).json({ error: 'Gagal menghapus koleksi' });
  }
};

exports.getBookmarksByCollection = async (req, res) => {
  const user_id = req.user.id;
  const collectionId = parseInt(req.params.id.replace('C', ''));

  try {
    const [rows] = await db.query(`
      SELECT b.*, GROUP_CONCAT(t.name) as tags
      FROM bookmarks b
      LEFT JOIN bookmark_tags bt ON b.id = bt.bookmark_id
      LEFT JOIN tags t ON bt.tag_id = t.id
      WHERE b.user_id = ? AND b.collection_id = ?
      GROUP BY b.id
    `, [user_id, collectionId]);

    const formatted = rows.map(item => ({
      ...item,
      id: formatId('B', item.id),
      tags: item.tags ? item.tags.split(',') : []
    }));

    res.json(formatted);
  } catch (err) {
    console.error('[GET COLLECTION BOOKMARKS ERROR]', err);
    res.status(500).json({ error: 'Gagal mengambil data' });
  }
};
