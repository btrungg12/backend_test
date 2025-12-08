const mongoose = require('mongoose');

const PollSchema = new mongoose.Schema({
    title: { type: String, required: true },
    description: { type: String },
    timezone: { type: String, default: 'GMT+7' },
    
    // --- CÁC TRƯỜNG DATE & TIME MỚI (FIX LỖI HIỂN THỊ LỊCH) ---
    startDate: { type: Date, required: true }, // Ngày bắt đầu Poll
    endDate: { type: Date, required: true },   // Ngày kết thúc Poll
    timeWindow: { type: String, default: '09:00-17:00' }, // Giờ bắt đầu/kết thúc hàng ngày
    // -------------------------------------------------------------
    
    status: { 
        type: String, 
        enum: ['Open', 'Closed'], 
        default: 'Open' 
    },
    finalTime: { // Thời gian đã chốt (Ví dụ: "Thu-14:00")
        type: String, 
        required: false, 
        default: null
    },
    host: { type: String, default: 'You' },
    
    // --- MỚI: DANH SÁCH NGƯỜI ĐƯỢC TAG ---
    participants: [{ type: String }], 

    // --- MỚI: KẾT QUẢ VOTE ---
    votes: [{
        voter: String,      
        slots: [String]     
    }], 

    // --- PHÂN QUYỀN: POLL THUỘC VỀ USER NÀO ---
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }

}, { timestamps: true });

module.exports = mongoose.model('Poll', PollSchema);