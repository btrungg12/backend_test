console.log("--> Bắt đầu chạy file app.js..."); 


const swaggerUi = require('swagger-ui-express');
const path = require('path');
const swaggerDocument = require(path.join(__dirname, '..', 'swagger.json'));
const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const connectDB = require('./config/db');
const startCronJobs = require('./utils/cronJob');

// --- 1. IMPORT TẤT CẢ ROUTES TẠI ĐÂY ---
const taskRoutes = require('./routes/taskRoutes');
const authRoutes = require('./routes/authRoutes');
const pollRoutes = require('./routes/pollRoutes');
const userRoutes = require('./routes/userRoutes');
const notificationRoutes = require('./routes/notificationRoutes'); 

dotenv.config();

// Kết nối Database
connectDB();
startCronJobs();

// --- 2. KHỞI TẠO APP (CHỈ 1 LẦN DUY NHẤT) ---
const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// --- 3. ĐĂNG KÝ ROUTES ---
app.use('/api/tasks', taskRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/polls', pollRoutes);
app.use('/api/users', userRoutes);          // API Tìm kiếm User nằm ở đây
app.use('/api/notifications', notificationRoutes); // API Thông báo nằm ở đây

// Route kiểm tra server sống hay chết
app.get('/', (req, res) => {
  res.send('API is running...');
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerDocument));

module.exports = app;