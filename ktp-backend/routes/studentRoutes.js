const express = require('express');
const router = express.Router();
const {
  getAllStudents,
  createStudent,
  getStudentById,
  updateStudent,
  deleteStudent,
  importStudents,
  downloadImportTemplate,
  searchStudentPublic,
  getStudentSuggestions,
} = require('../controllers/studentController');
const { protect } = require('../middleware/authMiddleware');
const multer = require('multer');

const storage = multer.memoryStorage();
const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        const allowedMimeTypes = [
            // 'text/csv', // Removed as backend now processes XLSX only
            'application/vnd.ms-excel', // .xls
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' // .xlsx
        ];
        if (allowedMimeTypes.includes(file.mimetype)) {
            cb(null, true);
        } else {
            cb(new Error('Format file tidak didukung! Hanya file Excel (.xls, .xlsx) yang diperbolehkan.'), false);
        }
    }
});

router.get('/public/search', searchStudentPublic);
router.get('/public/suggestions', getStudentSuggestions);
router.use(protect);

router.route('/')
  .get(getAllStudents)
  .post(createStudent);

router.post('/import', upload.single('fileImportSiswa'), importStudents);
router.get('/template', downloadImportTemplate);

router.route('/:id')
  .get(getStudentById)
  .put(updateStudent)
  .delete(deleteStudent);

module.exports = router;