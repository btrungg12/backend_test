const mongoose = require('mongoose');

const NotificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true }, // Người nhận
  sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // Người gửi (nếu có)
  type: { type: String, enum: ['deadline', 'invite', 'finalize', 'system'], default: 'system' },
  title: { type: String, required: true },
  message: { type: String },
  link: { type: String }, // Đường dẫn khi click vào (vd: /dashboard/groups/123)
  isRead: { type: Boolean, default: false },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Notification', NotificationSchema);