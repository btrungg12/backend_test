const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { prisma } = require('../config/db'); // Import Prisma từ file config

exports.register = async (req, res) => {
  try {
    const { firstName, lastName, email, password } = req.body;

    // 1. Kiểm tra email tồn tại (Dùng prisma.user.findUnique)
    const existingUser = await prisma.user.findUnique({
      where: { email }
    });
    
    if (existingUser) return res.status(400).json({ message: 'Email already exists' });

    // 2. Hash mật khẩu (Giữ nguyên logic cũ)
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    // 3. Tạo user mới (Dùng prisma.user.create)
    await prisma.user.create({
      data: {
        firstName,
        lastName,
        email,
        password: hashedPassword,
        avatar: '' // Giá trị mặc định
      }
    });

    res.status(201).json({ message: 'User created successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // 1. Tìm user
    const user = await prisma.user.findUnique({
      where: { email }
    });

    if (!user) return res.status(404).json({ message: 'User not found' });

    // 2. So sánh mật khẩu
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: 'Invalid credentials' });

    // 3. Tạo Token (Lưu ý: dùng user.id thay vì user._id của Mongo)
    const token = jwt.sign({ id: user.id }, 'SECRET_KEY_123', { expiresIn: '1d' });

    // 4. Trả về dữ liệu
    // QUAN TRỌNG: Map 'id' của Postgres thành '_id' để Frontend cũ không bị lỗi
    res.json({
      token,
      user: { 
        _id: user.id,  // Map giả lập _id cho Frontend vui
        id: user.id,   // ID thật của Postgres
        firstName: user.firstName, 
        lastName: user.lastName, 
        email: user.email 
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};