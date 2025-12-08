const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notificationController'); // Đảm bảo đường dẫn đúng
const { protect } = require('../middleware/authMiddleware'); // Middleware xác thực

// API lấy danh sách thông báo
router.get('/', protect, notificationController.getNotifications);

// API đánh dấu đã đọc
router.put('/:id/read', protect, notificationController.markAsRead);
router.put('/all/read', protect, notificationController.markAllAsRead); // (Nếu bạn có hàm này)

module.exports = router;