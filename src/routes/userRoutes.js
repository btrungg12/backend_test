const express = require('express');
const router = express.Router();
const userController = require('../controllers/userController');

// Định nghĩa route tìm kiếm
router.get('/search', userController.searchUsers);

module.exports = router;