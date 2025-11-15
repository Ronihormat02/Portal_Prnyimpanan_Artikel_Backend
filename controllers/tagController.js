const db = require('../config/db');
const formatId = require('../utils/idFormatter');

// ➕ Tambah tag
exports.createTag = async (req, res) => {
  const { name } = req.body;
  const user_id = req.user.id;

  if (!name) {
    return res.status(400).json({ error: 'Nama tag wajib diisi' });
  }

  try {
    await db.query('INSERT INTO tags (user_id, name) VALUES (?, ?)', [user_id, name]);
    res.status(201).json({ message: 'Tag berhasil dibuat' });
  } catch (err) {
    console.error('[CREATE TAG ERROR]', err);
    res.status(500).json({ error: 'Gagal membuat tag' });
  }
};

// 📥 Ambil semua tag user
exports.getAllTags = async (req, res) => {
  const user_id = req.user.id;

  try {
    const [rows] = await db.query('SELECT * FROM tags WHERE user_id = ?', [user_id]);
    const formatted = rows.map(item => ({
      ...item,
      id: formatId('D', item.id)
    }));
    res.status(200).json(formatted);
  } catch (err) {
    console.error('[GET TAGS ERROR]', err);
    res.status(500).json({ error: 'Gagal mengambil tag' });
  }
};

// 📄 Ambil 1 tag by ID
exports.getTagById = async (req, res) => {
  const id = parseInt(req.params.id.replace('D', ''));
  const user_id = req.user.id;

  try {
    const [rows] = await db.query(
      'SELECT * FROM tags WHERE id = ? AND user_id = ?',
      [id, user_id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Tag tidak ditemukan' });
    }

    const tag = rows[0];
    tag.id = formatId('D', tag.id);

    res.status(200).json(tag);
  } catch (err) {
    console.error('[GET TAG BY ID ERROR]', err);
    res.status(500).json({ error: 'Gagal mengambil tag' });
  }
};

// ✏️ Update tag
exports.updateTag = async (req, res) => {
  const id = parseInt(req.params.id.replace('D', ''));
  const user_id = req.user.id;
  const { name } = req.body;

  if (!name) {
    return res.status(400).json({ error: 'Nama tag wajib diisi' });
  }

  try {
    const [result] = await db.query(
      'UPDATE tags SET name = ? WHERE id = ? AND user_id = ?',
      [name, id, user_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Tag tidak ditemukan atau bukan milik kamu' });
    }

    res.status(200).json({ message: 'Tag berhasil diperbarui' });
  } catch (err) {
    console.error('[UPDATE TAG ERROR]', err);
    res.status(500).json({ error: 'Gagal memperbarui tag' });
  }
};

// ❌ Hapus tag
exports.deleteTag = async (req, res) => {
  const id = parseInt(req.params.id.replace('D', ''));
  const user_id = req.user.id;

  try {
    const [result] = await db.query(
      'DELETE FROM tags WHERE id = ? AND user_id = ?',
      [id, user_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Tag tidak ditemukan atau bukan milik kamu' });
    }

    res.status(200).json({ message: 'Tag berhasil dihapus' });
  } catch (err) {
    console.error('[DELETE TAG ERROR]', err);
    res.status(500).json({ error: 'Gagal menghapus tag' });
  }
};

exports.attachTagsToBookmark = async (req, res) => {
  const bookmarkId = parseInt(req.params.id.replace('B', ''));
  const user_id = req.user.id;
  const { tag_id } = req.body;


  if (!Array.isArray(tagIds) || tagIds.length === 0) {
    return res.status(400).json({ error: 'tagIds wajib berupa array dan tidak boleh kosong' });
  }

  try {
    // Cek bookmark milik user
    await db.query(
  'INSERT IGNORE INTO bookmark_tags (bookmark_id, tag_id) VALUES (?, ?)',
  [bookmarkId, tag_id]
);


    if (bookmarks.length === 0) {
      return res.status(404).json({ error: 'Bookmark tidak ditemukan' });
    }

    // Simpan semua tagId ke relasi
    const values = tagIds.map(tagId => [bookmarkId, tagId]);
    await db.query('INSERT IGNORE INTO bookmark_tags (bookmark_id, tag_id) VALUES ?', [values]);

    res.status(200).json({ message: 'Tag berhasil ditautkan ke bookmark' });
  } catch (err) {
    console.error('[ATTACH TAG ERROR]', err);
    res.status(500).json({ error: 'Gagal menautkan tag' });
  }
};


exports.getTagsForBookmark = async (req, res) => {
  const bookmarkId = parseInt(req.params.id.replace('B', ''));
  const user_id = req.user.id;

  try {
    const [tags] = await db.query(`
      SELECT t.id, t.name
      FROM tags t
      JOIN bookmark_tags bt ON t.id = bt.tag_id
      JOIN bookmarks b ON b.id = bt.bookmark_id
      WHERE b.id = ? AND b.user_id = ?
    `, [bookmarkId, user_id]);

    const formatted = tags.map(tag => ({
      ...tag,
      id: formatId('D', tag.id)
    }));

    res.status(200).json(formatted);
  } catch (err) {
    console.error('[GET TAGS FOR BOOKMARK ERROR]', err);
    res.status(500).json({ error: 'Gagal mengambil tag dari bookmark' });
  }
};

exports.detachTagFromBookmark = async (req, res) => {
  const bookmarkId = parseInt(req.params.bookmarkId.replace('B', ''));
  const tagId = parseInt(req.params.tagId.replace('D', ''));
  const user_id = req.user.id;

  try {
    // Cek bookmark milik user
    const [bookmarks] = await db.query(
      'SELECT * FROM bookmarks WHERE id = ? AND user_id = ?',
      [bookmarkId, user_id]
    );

    if (bookmarks.length === 0) {
      return res.status(404).json({ error: 'Bookmark tidak ditemukan atau bukan milik kamu' });
    }

    // Hapus relasi tag-bookmark
    const [result] = await db.query(
      'DELETE FROM bookmark_tags WHERE bookmark_id = ? AND tag_id = ?',
      [bookmarkId, tagId]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Tag tidak terkait dengan bookmark ini' });
    }

    res.status(200).json({ message: 'Tag berhasil dihapus dari bookmark' });
  } catch (err) {
    console.error('[DETACH TAG ERROR]', err);
    res.status(500).json({ error: 'Gagal menghapus tag dari bookmark' });
  }
};
