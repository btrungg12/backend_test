const Task = require('../models/Task');

// Lấy task của user hiện tại
exports.getTasks = async (req, res) => {
  try {
    // CHỈ TÌM TASK CỦA USER ĐANG ĐĂNG NHẬP
    const tasks = await Task.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(tasks);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// Tạo task mới
exports.createTask = async (req, res) => {
  try {
    const newTask = new Task({
        ...req.body,
        user: req.user._id // GẮN ID CỦA USER VÀO TASK
    });
    const savedTask = await newTask.save();
    res.status(201).json(savedTask);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// Sửa task (Chắc chắn là user sở hữu mới được sửa)
exports.updateTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Not found' });

    // Kiểm tra quyền
    if (task.user.toString() !== req.user._id.toString()) {
        return res.status(401).json({ message: 'Not authorized' });
    }

    const updatedTask = await Task.findByIdAndUpdate(req.params.id, req.body, { new: true });
    res.json(updatedTask);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// Xóa task
exports.deleteTask = async (req, res) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Not found' });

    if (task.user.toString() !== req.user._id.toString()) {
        return res.status(401).json({ message: 'Not authorized' });
    }

    await task.deleteOne(); // Hoặc findByIdAndDelete
    res.json({ message: 'Task deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};