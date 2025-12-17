const { PrismaClient } = require('@prisma/client');

// Khởi tạo Prisma Client (tương tự như mở kết nối)
const prisma = new PrismaClient();

const connectDB = async () => {
  try {
    // Thử kết nối đến PostgreSQL
    await prisma.$connect();
    console.log('✅ PostgreSQL Connected via Prisma...');
  } catch (error) {
    console.error(`❌ Connection Error: ${error.message}`);
    process.exit(1);
  }
};

// Export cả 2: 
// 1. prisma: để dùng trong các Controller (thay thế cho Model)
// 2. connectDB: để gọi trong app.js lúc khởi động server
module.exports = { prisma, connectDB };