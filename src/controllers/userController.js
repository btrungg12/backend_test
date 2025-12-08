const User = require('../models/User');

// Hàm an toàn để thoát các ký tự đặc biệt trong Regex
function escapeRegex(text) {
    return text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
}

exports.searchUsers = async (req, res) => {
  try {
    // 1. Lấy và dọn dẹp từ khóa
    let { q } = req.query;
    
    // DEBUG: In ra xem server nhận được gì
    console.log("Server received query:", q); 

    if (!q) return res.json([]);

    q = q.trim(); // Xóa khoảng trắng thừa
    const regex = new RegExp(escapeRegex(q), 'gi'); // 'g' là global, 'i' là case-insensitive

    // 2. Tìm kiếm (Bỏ bớt logic phức tạp để test trước)
    const users = await User.find({
      $or: [
        { firstName: { $regex: regex } },
        { lastName: { $regex: regex } },
        { email: { $regex: regex } }
      ]
    })
    .limit(10)
    .select('firstName lastName email avatar');

    // DEBUG: In ra số lượng tìm thấy
    console.log(`Found ${users.length} users`); 

    res.json(users);
    
  } catch (error) {
    console.error("Search Error:", error);
    res.status(500).json({ message: 'Server error' });
  }
};