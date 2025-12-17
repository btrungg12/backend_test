const { prisma } = require('../config/db');

// ============================================================
// 1. LẤY DANH SÁCH THÔNG BÁO
// Logic cũ: Lấy 20 cái mới nhất + đếm số chưa đọc
// ============================================================
exports.getNotifications = async (req, res) => {
  try {
    // Thay vì Notification.find(...).sort(...).limit(20)
    const notifications = await prisma.notification.findMany({
      where: { 
          recipientId: req.user.id // Prisma dùng recipientId thay vì recipient
      },
      orderBy: { 
          createdAt: 'desc' // Sắp xếp giảm dần (mới nhất lên đầu)
      },
      take: 20 // Limit 20 (y hệt code cũ)
    });
    
    // Thay vì countDocuments
    const unreadCount = await prisma.notification.count({
      where: { 
          recipientId: req.user.id, 
          isRead: false 
      }
    });

    // --- QUAN TRỌNG: MAPPING ---
    // Postgres trả về 'id', nhưng Frontend/Code cũ đang chờ '_id'
    // Ta map lại để Frontend không bị lỗi (dù code cũ có lỗi gì thì ta vẫn phải trả đúng định dạng cũ)
    const mappedNotifications = notifications.map(n => ({
        ...n,
        _id: n.id
    }));

    res.json({ notifications: mappedNotifications, unreadCount });
  } catch (error) {
    console.error("Get Notif Error:", error);
    res.status(500).json({ message: 'Server error' });
  }
};

// ============================================================
// 2. ĐÁNH DẤU ĐÃ ĐỌC (1 CÁI)
// ============================================================
exports.markAsRead = async (req, res) => {
  try {
    const { id } = req.params;

    // Thay vì findByIdAndUpdate
    await prisma.notification.update({
        where: { id },
        data: { isRead: true }
    });

    res.json({ success: true });
  } catch (error) {
    console.error("Mark Read Error:", error);
    // Code cũ trả 500 khi lỗi, tôi giữ nguyên (dù thực tế có thể là 404)
    res.status(500).json({ message: 'Server error' });
  }
};

// ============================================================
// 3. ĐÁNH DẤU ĐÃ ĐỌC (TẤT CẢ)
// ============================================================
exports.markAllAsRead = async (req, res) => {
  try {
    // Thay vì updateMany của Mongoose
    await prisma.notification.updateMany({
        where: { 
            recipientId: req.user.id, 
            isRead: false 
        },
        data: { isRead: true }
    });

    res.json({ success: true });
  } catch (error) {
    console.error("Mark All Read Error:", error);
    res.status(500).json({ message: 'Server error' });
  }
};