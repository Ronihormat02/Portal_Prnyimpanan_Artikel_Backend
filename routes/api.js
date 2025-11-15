// routes/api.js
const express = require('express');
const router = express.Router();
const multer = require('multer');
const fs = require('fs');
const path = require('path');

// =============================================
// ✅ AUTO-CREATE DIRECTORIES JIKA BELUM ADA
// =============================================
const ensureDirectories = () => {
  const directories = [
    'temp',
    'uploads', 
    'uploads/avatars'
  ];
  
  directories.forEach(dir => {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      console.log(`✅ Created directory: ${dir}`);
    }
  });
};

// Panggil function ini
ensureDirectories();

// =============================================
// MULTER CONFIGURATION
// =============================================
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, 'temp/'); // Temporary storage
  },
  filename: function (req, file, cb) {
    cb(null, Date.now() + '-' + file.originalname);
  }
});

const upload = multer({ 
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024 // 5MB limit
  }
});

// =============================================
// CONTROLLER IMPORTS
// =============================================
const auth = require('../controllers/authController');
const bookmarks = require('../controllers/bookmarkController');
const tags = require('../controllers/tagController');
const collections = require('../controllers/collectionController');
const verifyToken = require('../middleware/verifyToken');
const favorites = require('../controllers/favoriteController');
const filterTags = require('../controllers/filterTagController');
const forgotController = require('../controllers/forgotPasswordController');
const resetController = require('../controllers/resetPasswordController');
const verifyController = require("../controllers/verifyEmailController");
const profile = require('../controllers/profileController'); 

// =============================================
// ROUTES
// =============================================

// === AUTH ===
router.post('/auth/register', auth.register);
router.post('/auth/login', auth.login);

// === PROFILE ===
router.get('/profile', verifyToken, profile.getProfile);
router.put('/profile', verifyToken, profile.updateProfile);
router.put('/profile/change-password', verifyToken, profile.changePassword);
// ✅ TAMBAH ENDPOINT AVATAR
router.put('/profile/avatar', verifyToken, upload.single('avatar'), profile.uploadAvatar);
router.get('/profile/avatar/:userId', profile.getAvatar);

// === BOOKMARKS ===
router.post('/bookmarks', verifyToken, bookmarks.createBookmark);
router.get('/bookmarks', verifyToken, bookmarks.getUserBookmarks);
router.get('/bookmarks/:id', verifyToken, bookmarks.getBookmarkById);
router.delete('/bookmarks/:id', verifyToken, bookmarks.deleteBookmark);
router.put('/bookmarks/:id', verifyToken, bookmarks.updateBookmark);

// === COLLECTIONS ===
router.post('/collections', verifyToken, collections.createCollection);
router.get('/collections', verifyToken, collections.getUserCollections);
router.get('/collections/:id', verifyToken, collections.getCollectionById);
router.put('/collections/:id', verifyToken, collections.updateCollection);
router.delete('/collections/:id', verifyToken, collections.deleteCollection);
router.get('/collections/:id/bookmarks', verifyToken, collections.getBookmarksByCollection);

// === TAGS ===
router.post('/tags', verifyToken, tags.createTag);
router.get('/tags', verifyToken, tags.getAllTags);
router.get('/tags/:id', verifyToken, tags.getTagById);
router.put('/tags/:id', verifyToken, tags.updateTag);
router.delete('/tags/:id', verifyToken, tags.deleteTag);

router.post('/bookmarks/:id/tags', verifyToken, tags.attachTagsToBookmark);
router.get('/bookmarks/:id/tags', verifyToken, tags.getTagsForBookmark);
router.delete('/bookmarks/:bookmarkId/tags/:tagId', verifyToken, tags.detachTagFromBookmark);

// === FAVORITES ===
router.post('/favorites/toggle', verifyToken, favorites.toggleFavorite);
router.get('/favorites', verifyToken, favorites.getUserFavorites);
router.get('/favorites/status', verifyToken, favorites.getFavoriteStatus);

// === FILTER TAGS ===
router.get('/tags/:id/bookmarks', verifyToken, filterTags.filterBookmarksByTag);
router.post('/tags/filter/bookmarks', verifyToken, filterTags.filterBookmarksByMultipleTags);

router.post('/auth/forgot-password', forgotController.forgotPassword);
router.post('/auth/reset-password', resetController.resetPassword);
router.get("/auth/verify", verifyController.verifyEmail);

module.exports = router;