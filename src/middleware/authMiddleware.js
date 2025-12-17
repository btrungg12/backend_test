const jwt = require('jsonwebtoken');
const { prisma } = require('../config/db'); // Import Prisma

const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      // 1. Lấy token
      token = req.headers.authorization.split(' ')[1];
      
      // 2. Giải mã token
      const decoded = jwt.verify(token, 'SECRET_KEY_123'); // Khớp key với authController

      // 3. Tìm User trong Postgres (Thay thế Mongoose User.findById)
      const user = await prisma.user.findUnique({
        where: { id: decoded.id }
      });

      if (!user) {
        return res.status(401).json({ message: 'User not found' });
      }

      // 4. Loại bỏ password trước khi gán vào req
      // (Tương đương .select('-password') của Mongoose)
      delete user.password;
      
      req.user = user;
      
      next();
    } catch (error) {
      console.error(error);
      res.status(401).json({ message: 'Not authorized, token failed' });
    }
  }

  if (!token) {
    res.status(401).json({ message: 'Not authorized, no token' });
  }
};

module.exports = { protect };