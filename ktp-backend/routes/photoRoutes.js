
const express = require('express');
const router = express.Router();
const { 
    uploadStudentPhoto, 
    getStudentPhotoByNis,
    deleteStudentPhoto 
} = require('../controllers/photoController');
const { protect } = require('../middleware/authMiddleware');

// Rute ini bisa diakses publik jika foto disajikan secara statis dari folder /uploads
// Atau bisa dibuat terproteksi jika endpoint ini mengembalikan data foto (base64) atau path yang restricted
router.get('/:nis', getStudentPhotoByNis); // Endpoint ini bisa untuk mendapatkan info foto. Foto aktual dari /uploads/...

// Rute yang memerlukan autentikasi admin
router.post('/:nis', protect, uploadStudentPhoto); // Upload foto
router.delete('/:nis', protect, deleteStudentPhoto); // Hapus foto

module.exports = router;
