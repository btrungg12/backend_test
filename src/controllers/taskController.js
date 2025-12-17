const { prisma } = require('../config/db');

// ============================================================
// 🛠️ HÀM HELPER: MAP DỮ LIỆU
// Giúp Frontend cũ nhận được _id thay vì id
// ============================================================
const mapTask = (task) => ({ 
    ...task, 
    _id: task.id // Frontend quen dùng _id, ta chiều Frontend
});

// ============================================================
// 🎮 CÁC HÀM XỬ LÝ CHÍNH
// ============================================================

// 1. LẤY DANH SÁCH TASK CỦA USER
exports.getTasks = async (req, res) => {
  try {
    const tasks = await prisma.task.findMany({
      where: { 
          userId: req.user.id // Chỉ lấy task của user đang login
      },
      orderBy: { 
          createdAt: 'desc' // Sắp xếp mới nhất lên đầu
      }
    });
    
    // Map toàn bộ danh sách
    res.json(tasks.map(mapTask));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 2. TẠO TASK MỚI
exports.createTask = async (req, res) => {
  try {
    // Lấy các trường dữ liệu từ Body
    // Lưu ý: Prisma create cần đúng tên trường trong Schema
    const { title, deadline, description, scheduledDate, domainId, priority, status, color, domainLabel } = req.body;
    
    const newTask = await prisma.task.create({
      data: {
        title, 
        deadline: deadline ? new Date(deadline) : null, // Đảm bảo đúng định dạng Date
        description, 
        scheduledDate: scheduledDate ? new Date(scheduledDate) : null, 
        domainId, 
        priority, 
        status, 
        color, 
        domainLabel,
        userId: req.user.id // Gắn task này cho user đang login
      }
    });

    res.status(201).json(mapTask(newTask));
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// 3. SỬA TASK
exports.updateTask = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Tìm task xem có tồn tại không
    const existingTask = await prisma.task.findUnique({ where: { id }});
    
    if (!existingTask) return res.status(404).json({ message: 'Not found' });

    // Kiểm tra quyền: Phải là chủ sở hữu mới được sửa
    if (existingTask.userId !== req.user.id) {
        return res.status(401).json({ message: 'Not authorized' });
    }

    const updatedTask = await prisma.task.update({
      where: { id },
      data: req.body // Prisma tự động update các trường khớp tên
    });

    res.json(mapTask(updatedTask));
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

// 4. XÓA TASK
exports.deleteTask = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Tìm task
    const existingTask = await prisma.task.findUnique({ where: { id }});
    
    if (!existingTask) return res.status(404).json({ message: 'Not found' });

    // Kiểm tra quyền
    if (existingTask.userId !== req.user.id) {
        return res.status(401).json({ message: 'Not authorized' });
    }

    await prisma.task.delete({ where: { id } });
    
    res.json({ message: 'Task deleted' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};