const db = require('../config/db');
const formatId = require('../utils/idFormatter');

// ✅ Filter bookmark berdasarkan tag (single tag)
exports.filterBookmarksByTag = async (req, res) => {
  const rawTagId = req.params.id;
  const user_id = req.user.id;

  // Validasi input
  if (!rawTagId) {
    return res.status(400).json({ error: 'Tag ID harus disertakan' });
  }

  try {
    // Ekstrak ID numerik (support multiple prefix: T, D, dll)
    const tag_id = parseInt(rawTagId.replace(/^[A-Za-z]+/, ''));
    
    if (isNaN(tag_id)) {
      return res.status(400).json({ error: 'Format Tag ID tidak valid' });
    }

    // 1. Cek apakah tag dimiliki oleh user
    const [tagCheck] = await db.query(
      'SELECT id FROM tags WHERE id = ? AND user_id = ?',
      [tag_id, user_id]
    );

    if (tagCheck.length === 0) {
      return res.status(404).json({ error: 'Tag tidak ditemukan atau tidak memiliki akses' });
    }

    // 2. Query bookmark dengan tag tersebut
    const [bookmarks] = await db.query(
      `SELECT b.* FROM bookmarks b
       JOIN bookmark_tags bt ON b.id = bt.bookmark_id
       WHERE bt.tag_id = ? AND b.user_id = ?`,
      [tag_id, user_id]
    );

    // Format response
    const formatted = bookmarks.map(bookmark => ({
      ...bookmark,
      id: formatId('B', bookmark.id),
      collection_id: bookmark.collection_id ? formatId('C', bookmark.collection_id) : null
    }));

    res.status(200).json(formatted);

  } catch (err) {
    console.error('[FILTER BY TAG ERROR]', err);
    res.status(500).json({ 
      error: 'Gagal memfilter bookmark',
      detail: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};

// ✅ Filter bookmark berdasarkan multiple tags
exports.filterBookmarksByMultipleTags = async (req, res) => {
  const { tag_ids } = req.body;
  const user_id = req.user.id;

  // Validasi input
  if (!tag_ids || !Array.isArray(tag_ids)) {
    return res.status(400).json({ error: 'Tag IDs harus berupa array' });
  }

  if (tag_ids.length === 0) {
    return res.status(400).json({ error: 'Minimal satu Tag ID harus disertakan' });
  }

  try {
    // Format tag_ids dan validasi
    const formattedTagIds = tag_ids.map(id => {
      const numId = parseInt(id.toString().replace(/^[A-Za-z]+/, ''));
      if (isNaN(numId)) {
        throw new Error(`Tag ID tidak valid: ${id}`);
      }
      return numId;
    });

    // 1. Cek kepemilikan tag
    const [validTags] = await db.query(
      'SELECT id FROM tags WHERE id IN (?) AND user_id = ?',
      [formattedTagIds, user_id]
    );

    if (validTags.length !== formattedTagIds.length) {
      const invalidTags = formattedTagIds.filter(id => 
        !validTags.some(t => t.id === id)
      );
      return res.status(403).json({ 
        error: 'Tidak memiliki akses ke beberapa tag',
        invalidTags
      });
    }

    // 2. Query bookmark
    const [bookmarks] = await db.query(
      `SELECT DISTINCT b.* FROM bookmarks b
       JOIN bookmark_tags bt ON b.id = bt.bookmark_id
       WHERE bt.tag_id IN (?) AND b.user_id = ?`,
      [formattedTagIds, user_id]
    );

    // Format response
    const formatted = bookmarks.map(bookmark => ({
      ...bookmark,
      id: formatId('B', bookmark.id),
      collection_id: bookmark.collection_id ? formatId('C', bookmark.collection_id) : null
    }));

    res.status(200).json(formatted);

  } catch (err) {
    console.error('[FILTER BY MULTIPLE TAGS ERROR]', err);
    res.status(500).json({ 
      error: 'Gagal memfilter bookmark',
      detail: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }
};