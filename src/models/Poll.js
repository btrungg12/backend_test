const mongoose = require('mongoose');

const PollSchema = new mongoose.Schema({
    title: { type: String, required: true },
    description: { type: String },
    timezone: { type: String, default: 'GMT+7' },
    
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    timeWindow: { type: String, default: '09:00-17:00' }, 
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
    
    participants: [{ type: String }], 

    votes: [{
        voter: String,      
        slots: [String]     
    }], 

    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }

}, { timestamps: true });

module.exports = mongoose.model('Poll', PollSchema);
