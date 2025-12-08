const express = require('express');
const router = express.Router();
const taskController = require('../controllers/taskController');
const { protect } = require('../middleware/authMiddleware'); // <-- IMPORT QUAN TRỌNG

// --- ÁP DỤNG BẢO VỆ CHO TẤT CẢ CÁC ROUTE ---

// Cú pháp gọn: Gom các method cùng đường dẫn lại
router.route('/')
    .get(protect, taskController.getTasks)   // Phải có Token mới lấy được danh sách
    .post(protect, taskController.createTask); // Phải có Token mới tạo được task

router.route('/:id')
    .delete(protect, taskController.deleteTask) // Phải có Token mới xóa được
    .put(protect, taskController.updateTask);   // Phải có Token mới sửa được

module.exports = router;