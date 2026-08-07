
const express = require('express');
const router = express.Router();
const {
  getAllClasses,
  createClass,
  getClassById,
  updateClass,
  deleteClass,
} = require('../controllers/classController');
const { protect } = require('../middleware/authMiddleware'); // Middleware proteksi

// Semua rute di sini akan diproteksi
router.use(protect);

router.route('/')
  .get(getAllClasses)
  .post(createClass);

router.route('/:id')
  .get(getClassById)
  .put(updateClass)
  .delete(deleteClass);

module.exports = router;
