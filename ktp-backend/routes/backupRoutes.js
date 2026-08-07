'use strict';

const express = require('express');
const router = express.Router();
const backupController = require('../controllers/backupController');
const { protect } = require('../middleware/authMiddleware');

router.get('/export', protect, backupController.exportBackup);
router.post('/restore', protect, backupController.restoreBackup);

module.exports = router;
