const mongoose = require('mongoose');

const TaskSchema = new mongoose.Schema({
  title: { type: String, required: true },
  deadline: { type: Date },
  description: { type: String },
  scheduledDate: { type: Date, default: null },
  domainId: { 
    type: String, 
    default: 'study' 
  },
  
  priority: { 
    type: String, 
    enum: ['High', 'Medium', 'Normal'],
    default: 'Normal'
  },
  
  status: { 
    type: String, 
    default: 'To Do' 
  },

  color: { type: String, default: '#6366F1' },
  domainLabel: { type: String },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

}, { timestamps: true });

module.exports = mongoose.model('Task', TaskSchema);
