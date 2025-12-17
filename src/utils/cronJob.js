const cron = require('node-cron');
const { prisma } = require('../config/db'); // Dùng Prisma thay vì Mongoose Model

const startCronJobs = () => {
  console.log('⏳ Deadline Monitor Started...');

  // Chạy mỗi 5 phút một lần
  cron.schedule('*/5 * * * *', async () => {
    try {
      const now = new Date();
      const thirtyMinutesLater = new Date(now.getTime() + 30 * 60000);
      const fiveMinutesAgo = new Date(now.getTime() - 5 * 60000);

      // --- 1. SẮP ĐẾN HẠN (DEADLINE APPROACHING) ---
      const approachingTasks = await prisma.task.findMany({
        where: {
          status: { not: 'Done' },
          deadline: {
            gt: now,
            lte: thirtyMinutesLater
          }
        }
      });

      for (const task of approachingTasks) {
        // Kiểm tra xem đã thông báo chưa
        const exists = await prisma.notification.findFirst({
          where: {
            recipientId: task.userId,
            type: 'deadline',
            message: { contains: task.title }
          }
        });

        if (!exists) {
            await prisma.notification.create({
                data: {
                    recipientId: task.userId,
                    type: 'deadline',
                    title: 'Deadline Approaching! ⏳',
                    message: `Task "${task.title}" is due in less than 30 minutes.`,
                    link: '/dashboard/tasks',
                    isRead: false
                }
            });
            console.log(`--> Notified approaching: ${task.title}`);
        }
      }

      // --- 2. QUÁ HẠN (OVERDUE) ---
      const overdueTasks = await prisma.task.findMany({
        where: {
            status: { not: 'Done' },
            deadline: {
                lt: now,
                gt: fiveMinutesAgo
            }
        }
      });

      for (const task of overdueTasks) {
         const exists = await prisma.notification.findFirst({
            where: {
                recipientId: task.userId,
                type: 'deadline',
                title: 'Task Overdue! 🚨',
                message: { contains: task.title }
            }
         });

         if (!exists) {
            await prisma.notification.create({
                data: {
                    recipientId: task.userId,
                    type: 'deadline',
                    title: 'Task Overdue! 🚨',
                    message: `You missed the deadline for "${task.title}".`,
                    link: '/dashboard/tasks',
                    isRead: false
                }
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