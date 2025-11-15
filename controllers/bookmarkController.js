const db = require('../config/db');
const formatId = require('../utils/idFormatter');

function isValidUrl(url) {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

// ======================================================
// ✅ CREATE BOOKMARK (TITLE WAJIB, COLLECTION DIPARSE)
// ======================================================
exports.createBookmark = async (req, res) => {
  const { title, url, description, collection_id, tag_ids } = req.body;
  const user_id = req.user.id;

  if (!title || title.trim() === "") {
    return res.status(400).json({ error: 'Title wajib diisi' });
  }

  if (!url || !isValidUrl(url)) {
    return res.status(400).json({ error: 'URL tidak valid' });
  }

  // Convert "C8" → 8
  let collectionId = null;
  if (collection_id) {
    collectionId = parseInt(String(collection_id).replace(/\D/g, ''), 10);
    if (isNaN(collectionId)) collectionId = null;
  }

  try {
    const [result] = await db.query(
      `INSERT INTO bookmarks (user_id, title, url, description, collection_id) 
       VALUES (?, ?, ?, ?, ?)`,
      [user_id, title, url, description || '', collectionId]
    );

    const bookmarkId = result.insertId;

    if (Array.isArray(tag_ids) && tag_ids.length > 0) {
      const cleanTagIds = tag_ids
        .map(id => parseInt(String(id).replace(/\D/g, ''), 10))
        .filter(n => !isNaN(n));

      if (cleanTagIds.length > 0) {
        const values = cleanTagIds.map(tag_id => [bookmarkId, tag_id]);
        await db.query(
          'INSERT INTO bookmark_tags (bookmark_id, tag_id) VALUES ?',
          [values]
        );
      }
    }

    return res.status(201).json({
      message: 'Bookmark berhasil ditambahkan',
      id: formatId('B', bookmarkId)
    });

  } catch (err) {
    console.error('[CREATE BOOKMARK ERROR]', err);
    res.status(500).json({ error: 'Gagal menambahkan bookmark' });
  }
};


// ======================================================
// ✅ GET USER BOOKMARKS
// ======================================================
exports.getUserBookmarks = async (req, res) => {
  const user_id = req.user.id;

  try {
    const [data] = await db.query(`
      SELECT 
        b.id,
        b.title,
        b.url,
        b.description,
        b.collection_id,
        c.name AS collection_name,
        GROUP_CONCAT(t.name) AS tags
      FROM bookmarks b
      LEFT JOIN bookmark_tags bt ON b.id = bt.bookmark_id
      LEFT JOIN tags t ON bt.tag_id = t.id
      LEFT JOIN collections c ON b.collection_id = c.id
      WHERE b.user_id = ?
      GROUP BY b.id
    `, [user_id]);

    const formatted = data.map(item => ({
      ...item,
      id: formatId('B', item.id),
      collection_id: item.collection_id ? formatId('C', item.collection_id) : null,
      tags: item.tags ? item.tags.split(',') : []
    }));

    res.status(200).json(formatted);

  } catch (err) {
    console.error('[GET BOOKMARKS ERROR]', err);
    res.status(500).json({ error: 'Gagal mengambil data bookmark' });
  }
};


// ======================================================
// ✅ DELETE BOOKMARK + RELASI
// ======================================================
exports.deleteBookmark = async (req, res) => {
  const id = parseInt(String(req.params.id).replace(/\D/g, ''), 10);
  const user_id = req.user.id;

  try {
    await db.query('DELETE FROM bookmark_tags WHERE bookmark_id = ?', [id]);
    await db.query('DELETE FROM favorites WHERE bookmark_id = ?', [id]);

    const [result] = await db.query(
      'DELETE FROM bookmarks WHERE id = ? AND user_id = ?',
      [id, user_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Bookmark tidak ditemukan atau bukan milik kamu' });
    }

    res.status(200).json({ message: 'Bookmark dan relasinya berhasil dihapus' });

  } catch (err) {
    console.error('[DELETE BOOKMARK ERROR]', err);
    res.status(500).json({ error: 'Gagal menghapus bookmark' });
  }
};


// ======================================================
// ✅ GET BOOKMARK BY ID
// ======================================================
exports.getBookmarkById = async (req, res) => {
  const id = parseInt(String(req.params.id).replace(/\D/g, ''), 10);
  const user_id = req.user.id;

  try {
    const [rows] = await db.query(
      'SELECT * FROM bookmarks WHERE id = ? AND user_id = ?',
      [id, user_id]
    );

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Bookmark tidak ditemukan' });
    }

    const bookmark = rows[0];
    bookmark.id = formatId('B', bookmark.id);

    res.status(200).json(bookmark);

  } catch (err) {
    console.error('[GET BOOKMARK BY ID ERROR]', err);
    res.status(500).json({ error: 'Gagal mengambil bookmark' });
  }
};


// ======================================================
// ✅ UPDATE BOOKMARK + UPDATE TAGS
// ======================================================
exports.updateBookmark = async (req, res) => {
  const id = parseInt(String(req.params.id).replace(/\D/g, ''), 10);
  const user_id = req.user.id;
  const { url, title, description, collection_id, tag_ids } = req.body;

  if (!title || title.trim() === "") {
    return res.status(400).json({ error: 'Title wajib diisi' });
  }

  // Convert "C8" → 8
  let collectionId = null;
  if (collection_id) {
    collectionId = parseInt(String(collection_id).replace(/\D/g, ''), 10);
    if (isNaN(collectionId)) collectionId = null;
  }

  try {
    // ✅ Update data utama bookmark
    const [result] = await db.query(
      `UPDATE bookmarks 
       SET url = ?, title = ?, description = ?, collection_id = ?
       WHERE id = ? AND user_id = ?`,
      [url, title, description || '', collectionId, id, user_id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Bookmark tidak ditemukan atau bukan milik kamu' });
    }

    // ✅ Jika ada tag baru → sync ulang relasi
    if (Array.isArray(tag_ids)) {
      await db.query('DELETE FROM bookmark_tags WHERE bookmark_id = ?', [id]);

      const cleanTagIds = tag_ids
        .map(tag => parseInt(String(tag).replace(/\D/g, ''), 10))
        .filter(n => !isNaN(n));

      if (cleanTagIds.length > 0) {
        const values = cleanTagIds.map(tag_id => [id, tag_id]);
        await db.query(
          `INSERT INTO bookmark_tags (bookmark_id, tag_id) VALUES ?`,
          [values]
        );
      }
    }

    res.status(200).json({ message: 'Bookmark berhasil diperbarui' });

  } catch (err) {
    console.error('[UPDATE BOOKMARK ERROR]', err);
    res.status(500).json({ error: 'Gagal memperbarui bookmark' });
  }
};
