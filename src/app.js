console.log("--> Bắt đầu chạy file app.js..."); 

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
// Danh sách các domain được phép truy cập
const allowedOrigins = [
    'http://localhost:5173', // Local Frontend (Vite thường chạy cổng 5173/3000)
    'http://localhost:3000', // Local Frontend (nếu dùng Create React App)
    'https://uitask-app.vercel.app', // <-- DOMAIN CÔNG KHAI CỦA FE TRÊN VERCEL/AMPLIFY
];

app.use(cors({
    origin: (origin, callback) => {
        // Cho phép truy cập nếu origin nằm trong danh sách, hoặc nếu không có origin (ví dụ: Postman)
        if (!origin || allowedOrigins.includes(origin)) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true // Quan trọng để cho phép gửi/nhận cookies (JWT, session)
}));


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

module.exports = app;