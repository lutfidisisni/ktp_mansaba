
const express = require('express');
const router = express.Router();
const { 
    getCardSettings, 
    updateCardSettings,
    uploadCardBackground
} = require('../controllers/cardSettingsController');
const { protect } = require('../middleware/authMiddleware');


router.get('/', getCardSettings); // Endpoint publik

// Semua rute di bawah ini akan diproteksi
router.put('/', protect, updateCardSettings);
router.post('/upload-background/:type', protect, uploadCardBackground);


module.exports = router;
