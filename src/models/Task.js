const mongoose = require('mongoose');

const TaskSchema = new mongoose.Schema({
  title: { type: String, required: true },
  deadline: { type: Date },
  description: { type: String },
  scheduledDate: { type: Date, default: null },
  // Lưu loại công việc (Study, Club, Self)
  domainId: { 
    type: String, 
    default: 'study' 
  },
  
  // Lưu mức độ ưu tiên
  priority: { 
    type: String, 
    enum: ['High', 'Medium', 'Normal'],
    default: 'Normal'
  },
  
  // Trạng thái (To Do, In Progress, Done)
  status: { 
    type: String, 
    default: 'To Do' 
  },

  // Màu sắc (Lưu luôn để đỡ phải map lại ở FE)
  color: { type: String, default: '#6366F1' },
  domainLabel: { type: String },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

}, { timestamps: true }); // Tự động tạo ngày tạo/ngày sửa

module.exports = mongoose.model('Task', TaskSchema);