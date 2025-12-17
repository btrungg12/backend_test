const { prisma } = require('../config/db');

exports.searchUsers = async (req, res) => {
  try {
    // 1. Lấy và dọn dẹp từ khóa
    let { q } = req.query;
    
    // DEBUG: In ra xem server nhận được gì
    console.log("Server received query:", q); 

    if (!q) return res.json([]);

    q = q.trim(); // Xóa khoảng trắng thừa

    // 2. Tìm kiếm bằng Prisma
    // Thay vì dùng Regex phức tạp, Prisma có 'contains' với 'mode: insensitive' (không phân biệt hoa thường)
    const users = await prisma.user.findMany({
      where: {
        OR: [
          { firstName: { contains: q, mode: 'insensitive' } },
          { lastName:  { contains: q, mode: 'insensitive' } },
          { email:     { contains: q, mode: 'insensitive' } }
        ]
      },
      take: 10, // Thay cho limit(10)
      select: { 
          id: true, 
          firstName: true, 
          lastName: true, 
          email: true, 
          avatar: true 
      }
    });

    // DEBUG: In ra số lượng tìm thấy
    console.log(`Found ${users.length} users`); 

    // 3. Map _id để Frontend cũ không bị lỗi
    const mappedUsers = users.map(u => ({
        ...u,
        _id: u.id
    }));

    res.json(mappedUsers);
    
  } catch (error) {
    console.error("Search Error:", error);
    res.status(500).json({ message: 'Server error' });
  }
};