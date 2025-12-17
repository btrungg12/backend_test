console.log("--> Bắt đầu chạy file app.js...");

const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');

// --- SỬA DÒNG NÀY (Thêm dấu ngoặc nhọn { }) ---
const { connectDB } = require('./config/db'); 

const startCronJobs = require('./utils/cronJob');

// --- 1. IMPORT ROUTES ---
const taskRoutes = require('./routes/taskRoutes');
const authRoutes = require('./routes/authRoutes');
const pollRoutes = require('./routes/pollRoutes');
const userRoutes = require('./routes/userRoutes');
const notificationRoutes = require('./routes/notificationRoutes'); 

dotenv.config();

// Kết nối Database
connectDB();
startCronJobs();

// --- 2. KHỞI TẠO APP ---
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// --- 3. ROUTES ---
app.use('/api/tasks', taskRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/polls', pollRoutes);
app.use('/api/users', userRoutes);
app.use('/api/notifications', notificationRoutes);

// Route kiểm tra server sống hay chết
app.get('/', (req, res) => {
  res.send('API is running...');
});

// PORT
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

module.exports = app;