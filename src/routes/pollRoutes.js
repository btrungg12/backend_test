const express = require('express');
const router = express.Router();
const pollController = require('../controllers/pollController');
const { protect } = require('../middleware/authMiddleware'); // <-- IMPORT QUAN TRỌNG

// --- NHÓM CẦN ĐĂNG NHẬP (QUẢN LÝ) ---
// Phải có Token mới xem được danh sách của mình, tạo mới hoặc xóa
router.get('/', protect, pollController.getPolls);
router.post('/', protect, pollController.createPoll);
router.delete('/:id', protect, pollController.deletePoll);

// --- NHÓM PUBLIC (AI CŨNG DÙNG ĐƯỢC) ---
// Để bạn bè có link là vào Vote được luôn, không cần login
router.get('/:id', pollController.getPollById); 
router.post('/:id/vote', protect, pollController.submitVote);
router.post('/:id/join', pollController.joinPoll);
router.post('/:id/finalize', protect, pollController.finalizePoll);
module.exports = router;