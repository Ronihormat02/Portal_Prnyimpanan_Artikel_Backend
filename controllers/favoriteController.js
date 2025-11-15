const db = require('../config/db');
const formatId = require('../utils/idFormatter');

/* ================================
   GET FAVORITE STATUS
================================ */
exports.getFavoriteStatus = async (req, res) => {
  const user_id = req.user.id;
  const { bookmark_ids } = req.query;

  if (!bookmark_ids) {
    return res.status(400).json({ error: 'Bookmark IDs wajib diisi' });
  }

  try {
    const ids = bookmark_ids
      .split(',')
      .map(id => parseInt(String(id).replace(/\D/g, ''), 10))
      .filter(id => !isNaN(id));

    if (ids.length === 0) return res.status(200).json({});

    const [favorites] = await db.query(
      'SELECT bookmark_id FROM favorites WHERE user_id = ? AND bookmark_id IN (?)',
      [user_id, ids]
    );

    const favoriteMap = {};
    favorites.forEach(fav => {
      favoriteMap[`B${fav.bookmark_id}`] = true;
    });

    res.status(200).json(favoriteMap);

  } catch (err) {
    console.error('[GET FAVORITE STATUS ERROR]', err);
    res.status(500).json({ error: 'Gagal mengambil status favorit' });
  }
};


/* ================================
   TOGGLE FAVORITE
================================ */
exports.toggleFavorite = async (req, res) => {
  let { bookmark_id } = req.body;
  const user_id = req.user.id;

  try {
    bookmark_id = parseInt(String(bookmark_id).replace(/\D/g, ''), 10);
    if (isNaN(bookmark_id)) return res.status(400).json({ error: 'Bookmark ID tidak valid' });

    const [exists] = await db.query(
      'SELECT * FROM favorites WHERE user_id = ? AND bookmark_id = ?',
      [user_id, bookmark_id]
    );

    if (exists.length > 0) {
      await db.query(
        'DELETE FROM favorites WHERE user_id = ? AND bookmark_id = ?',
        [user_id, bookmark_id]
      );
      return res.status(200).json({
        message: 'Bookmark berhasil dihapus dari favorit',
        is_favorite: false,
        bookmark_id
      });
    }

    const [result] = await db.query(
      'INSERT INTO favorites (user_id, bookmark_id) VALUES (?, ?)',
      [user_id, bookmark_id]
    );

    return res.status(201).json({
      message: 'Bookmark berhasil ditambahkan ke favorit',
      favorite_id: `F${result.insertId}`,
      is_favorite: true,
      bookmark_id
    });

  } catch (err) {
    console.error('[TOGGLE FAVORITE ERROR]', err);
    res.status(500).json({ error: 'Gagal mengupdate favorit' });
  }
};


/* ================================
   GET USER FAVORITES
================================ */
exports.getUserFavorites = async (req, res) => {
  const user_id = req.user.id;

  try {
    const [favorites] = await db.query(
      `SELECT id, bookmark_id, created_at
       FROM favorites
       WHERE user_id = ?`,
      [user_id]
    );

    if (favorites.length === 0) return res.status(200).json([]);

    const bookmarkIds = favorites.map(f => f.bookmark_id);

    // ✅ Sekarang kita ambil title & description yang asli dari DB
    const [bookmarks] = await db.query(
      `SELECT 
        b.id,
        b.url,
        b.title,
        b.description,
        c.name AS collection_name
       FROM bookmarks b
       LEFT JOIN collections c ON b.collection_id = c.id
       WHERE b.id IN (?)`,
      [bookmarkIds]
    );

    const [bookmarkTags] = await db.query(
      `SELECT 
        bt.bookmark_id,
        t.name as tag_name
       FROM bookmark_tags bt
       JOIN tags t ON bt.tag_id = t.id
       WHERE bt.bookmark_id IN (?)`,
      [bookmarkIds]
    );

    const formatted = favorites.map(fav => {
      const bm = bookmarks.find(b => b.id === fav.bookmark_id);
      const tags = bookmarkTags
        .filter(t => t.bookmark_id === fav.bookmark_id)
        .map(t => t.tag_name);

      return {
        bookmark_id: `B${fav.bookmark_id}`,
        favorite_id: `F${fav.id}`,
        title: bm?.title || "(Tanpa Judul)",
        url: bm?.url || "",
        description: bm?.description || "",
        collection_name: bm?.collection_name || null,
        tags,
        favorited_at: fav.created_at
      };
    });

    res.status(200).json(formatted);

  } catch (err) {
    console.error('[GET FAVORITES ERROR]', err);
    res.status(500).json({ error: 'Gagal mengambil daftar favorit' });
  }
};
