const cron = require('node-cron');
const Task = require('../models/Task');
const Notification = require('../models/Notification');

const startCronJobs = () => {
  console.log('⏳ Deadline Monitor Started...');

  // Chạy mỗi 5 phút một lần (*/5 * * * *)
  cron.schedule('*/5 * * * *', async () => {
    try {
      const now = new Date();
      const thirtyMinutesLater = new Date(now.getTime() + 30 * 60000);
      const fiveMinutesAgo = new Date(now.getTime() - 5 * 60000);

      // 1. DEADLINE APPROACHING (Sắp đến hạn trong 30 phút tới)
      // Tìm task chưa xong VÀ deadline nằm trong khoảng (hiện tại -> 30p nữa)
      // Logic này giúp tránh spam (chỉ báo 1 lần khi task lọt vào khung giờ này)
      const approachingTasks = await Task.find({
        status: { $ne: 'Done' },
        deadline: { 
            $gt: now, 
            $lte: thirtyMinutesLater 
        }
      });

      for (const task of approachingTasks) {
        // Kiểm tra xem đã thông báo chưa để tránh trùng lặp (Optional nhưng tốt)
        const exists = await Notification.findOne({
            recipient: task.user,
            type: 'deadline',
            message: { $regex: task.title } // Check trùng lặp đơn giản
        });

        if (!exists) {
            await Notification.create({
                recipient: task.user,
                type: 'deadline',
                title: 'Deadline Approaching! ⏳',
                message: `Task "${task.title}" is due in less than 30 minutes.`,
                link: '/dashboard/tasks',
                isRead: false
            });
            console.log(`--> Notified approaching: ${task.title}`);
        }
      }

      // 2. TASK OVERDUE (Đã quá hạn)
      // Tìm task chưa xong VÀ deadline đã qua (trong khoảng 5 phút trước)
      const overdueTasks = await Task.find({
        status: { $ne: 'Done' },
        deadline: { 
            $lt: now,
            $gt: fiveMinutesAgo 
        }
      });

      for (const task of overdueTasks) {
         // Tương tự, kiểm tra để không spam
         const exists = await Notification.findOne({
            recipient: task.user,
            type: 'deadline',
            title: 'Task Overdue! 🚨',
            message: { $regex: task.title }
        });

        if (!exists) {
            await Notification.create({
                recipient: task.user,
                type: 'deadline', // Hoặc tạo type 'overdue' nếu muốn icon khác
                title: 'Task Overdue! 🚨',
                message: `You missed the deadline for "${task.title}".`,
                link: '/dashboard/tasks',
                isRead: false
            });
            console.log(`--> Notified overdue: ${task.title}`);
        }
      }

    } catch (error) {
      console.error('Cron Job Error:', error);
    }
  });
};

module.exports = startCronJobs;