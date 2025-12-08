const Notification = require('../models/Notification');

// 1. Lấy danh sách thông báo của user hiện tại
exports.getNotifications = async (req, res) => {
  try {
    // Sử dụng _id để chắc chắn khớp với dữ liệu trong MongoDB
    const notifications = await Notification.find({ recipient: req.user._id })
      .sort({ createdAt: -1 }) // Mới nhất lên đầu
      .limit(20); // Chỉ lấy 20 cái gần nhất
    
    // Đếm số lượng chưa đọc
    const unreadCount = await Notification.countDocuments({ recipient: req.user._id, isRead: false });

    res.json({ notifications, unreadCount });
  } catch (error) {
    console.error("Get Notif Error:", error);
    res.status(500).json({ message: 'Server error' });
  }
};

// 2. Đánh dấu đã đọc (MỘT cái cụ thể)
exports.markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    await Notification.findByIdAndUpdate(id, { isRead: true });
    res.json({ success: true });
  } catch (error) {
    console.error("Mark Read Error:", error);
    res.status(500).json({ message: 'Server error' });
  }
};

// 3. Đánh dấu đã đọc (TẤT CẢ)
// Hàm này CẦN PHẢI CÓ để khớp với route: router.put('/all/read', ...)
exports.markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
        { recipient: req.user._id, isRead: false }, 
        { isRead: true }
    );
    res.json({ success: true });
  } catch (error) {
    console.error("Mark All Read Error:", error);
    res.status(500).json({ message: 'Server error' });
  }
};