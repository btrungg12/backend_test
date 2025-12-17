const { prisma } = require('../config/db');

// ============================================================
// 🛠️ HÀM HELPER: BIẾN ĐỔI DỮ LIỆU (QUAN TRỌNG NHẤT)
// Giúp Frontend cũ (JSON phẳng) chạy được trên Database mới (3 bảng)
// ============================================================
const formatPollResponse = (poll) => {
    if (!poll) return null;

    // 1. Map Participants: Từ mảng Object [{name: "A"}, {name: "B"}] -> Mảng String ["A", "B"]
    const participantNames = poll.participants ? poll.participants.map(p => p.name) : [];
    
    // 2. Map Votes: Từ trường 'voterName' (DB mới) sang 'voter' (Frontend cũ)
    const formattedVotes = poll.votes ? poll.votes.map(v => ({
        voter: v.voterName, // Frontend cũ dùng key 'voter'
        slots: v.slots
    })) : [];

    const totalParticipants = participantNames.length + 1; // +1 cho Host
    const votedCount = formattedVotes.length;

    return {
        ...poll,
        _id: poll.id, // Frontend dùng _id (MongoDB style), ta map id của Postgres sang
        participants: participantNames, // Trả về mảng string như cũ
        votes: formattedVotes,          // Trả về cấu trúc vote cũ
        responses: `${votedCount} / ${totalParticipants} submitted`
    };
};

// ============================================================
// 🎮 CÁC HÀM XỬ LÝ CHÍNH
// ============================================================

// 1. LẤY DANH SÁCH POLL
exports.getPolls = async (req, res) => {
  try {
    const myName = `${req.user.firstName} ${req.user.lastName}`;
    
    const polls = await prisma.poll.findMany({
        where: {
            OR: [
                { hostId: req.user.id }, // Của mình tạo
                // Hoặc mình có tên trong danh sách tham gia (tìm trong bảng con)
                { participants: { some: { name: myName } } }
            ]
        },
        // BẮT BUỘC: Phải include (join) 2 bảng con để lấy dữ liệu
        include: { participants: true, votes: true }, 
        orderBy: { createdAt: 'desc' }
    });
    
    // Map toàn bộ danh sách trước khi trả về
    res.json(polls.map(formatPollResponse));
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 2. TẠO POLL MỚI
exports.createPoll = async (req, res) => {
  try {
    const { title, description, timezone, startDate, endDate, timeWindow, participants, invitedIds } = req.body;
    
    if (!startDate || !endDate) return res.status(400).json({ message: 'Start/End date required.' });

    // Chuyển mảng string ["Tung", "Lam"] thành cấu trúc Prisma [{name: "Tung"}, ...]
    const participantsData = participants 
        ? participants.map(name => ({ name })) 
        : [];

    const hostName = `${req.user.firstName} ${req.user.lastName}`;

    const newPoll = await prisma.poll.create({
        data: {
            title, description, timezone, startDate, endDate, timeWindow,
            status: 'Open',
            hostId: req.user.id,
            // Prisma tự động insert vào bảng PollParticipant
            participants: { create: participantsData }
            // Votes lúc tạo mặc định là rỗng, không cần thêm
        },
        include: { participants: true, votes: true }
    });

    // --- LOGIC THÔNG BÁO (GIỮ NGUYÊN) ---
    if (invitedIds && invitedIds.length > 0) {
        const notifs = invitedIds.map(uid => ({
            recipientId: uid,
            senderId: req.user.id,
            type: 'invite',
            title: 'New Poll Invitation',
            message: `${hostName} invited you to vote on "${title}".`,
            link: `/dashboard/groups/${newPoll.id}`,
            isRead: false
        }));
        await prisma.notification.createMany({ data: notifs });
    }

    res.status(201).json(formatPollResponse(newPoll));
  } catch (error) { 
    console.error("Lỗi tạo poll:", error);
    res.status(400).json({ message: error.message }); 
  }
};

// 3. XÓA POLL
exports.deletePoll = async (req, res) => {
    try {
      const { id } = req.params;
      const poll = await prisma.poll.findUnique({ where: { id } });
      
      if (!poll) return res.status(404).json({ message: 'Poll not found' });
      // Kiểm tra quyền chủ sở hữu
      if (poll.hostId !== req.user.id) return res.status(401).json({ message: 'Not authorized' });
  
      // Nhờ cascade trong schema, xóa Poll là tự xóa hết Vote và Participant kèm theo
      await prisma.poll.delete({ where: { id } });
      res.json({ message: 'Poll deleted' });
    } catch (error) { res.status(500).json({ message: error.message }); }
};

// 4. LẤY CHI TIẾT 1 POLL
exports.getPollById = async (req, res) => {
  try {
    const poll = await prisma.poll.findUnique({
        where: { id: req.params.id },
        include: { participants: true, votes: true }
    });
    
    if (!poll) return res.status(404).json({ message: 'Poll not found' });
    res.json(formatPollResponse(poll));
  } catch (error) { res.status(500).json({ message: error.message }); }
};

// 5. VOTE (XỬ LÝ LOGIC BẢNG VOTE RIÊNG - KHÁC HOÀN TOÀN CŨ)
exports.submitVote = async (req, res) => {
    try {
        const { id } = req.params;
        const { voter, slots } = req.body; // Frontend gửi: voter, slots

        const poll = await prisma.poll.findUnique({ where: { id } });
        if (!poll) return res.status(404).json({ message: 'Poll not found' });
        if (poll.status === 'Closed') return res.status(403).json({ message: 'Closed.' });

        // Dùng UPSERT: Nếu ông này vote rồi thì update slots, chưa thì tạo mới
        // Đây là điểm mạnh của thiết kế tách bảng!
        await prisma.vote.upsert({
            where: {
                pollId_voterName: { // Dựa trên cái @@unique([pollId, voterName]) trong schema
                    pollId: id,
                    voterName: voter
                }
            },
            update: { slots: slots },
            create: {
                pollId: id,
                voterName: voter,
                slots: slots
            }
        });

        // Lấy lại data mới nhất để trả về Frontend cập nhật UI
        const updatedPoll = await prisma.poll.findUnique({
            where: { id },
            include: { participants: true, votes: true }
        });

        // Thông báo
        if (poll.hostId !== req.user.id) {
            await prisma.notification.create({
                data: {
                    recipientId: poll.hostId,
                    senderId: req.user.id,
                    type: 'system',
                    title: 'New Vote',
                    message: `${voter} just voted on "${poll.title}".`,
                    link: `/dashboard/groups/${poll.id}`
                }
            });
        }

        res.json(formatPollResponse(updatedPoll));
    } catch (error) { 
        console.error("Vote Error:", error);
        res.status(500).json({ message: error.message }); 
    }
};

// 6. THAM GIA (JOIN)
exports.joinPoll = async (req, res) => {
    try {
        const { id } = req.params;
        const { name } = req.body; 

        // Kiểm tra xem đã có trong bảng Participant chưa
        const existing = await prisma.pollParticipant.findFirst({
            where: { pollId: id, name: name }
        });

        if (!existing) {
            // Insert vào bảng PollParticipant
            await prisma.pollParticipant.create({
                data: { pollId: id, name: name }
            });
        }
        
        const updatedPoll = await prisma.poll.findUnique({ 
            where: { id },
            include: { participants: true, votes: true }
        });
        
        res.json(formatPollResponse(updatedPoll));
    } catch (error) { res.status(500).json({ message: error.message }); }
};

// 7. CHỐT LỊCH (FINALIZE)
exports.finalizePoll = async (req, res) => {
    try {
        const { id } = req.params;
        const { finalTime } = req.body;

        const poll = await prisma.poll.findUnique({ 
            where: { id }, 
            include: { participants: true } // Lấy participants để gửi notif
        });

        if (!poll) return res.status(404).json({ message: 'Poll not found' });
        if (poll.hostId !== req.user.id) return res.status(401).json({ message: 'Not authorized' });

        await prisma.poll.update({
            where: { id },
            data: { finalTime, status: 'Closed' }
        });

        const notificationsData = [{
            recipientId: req.user.id,
            type: 'finalize',
            title: 'Schedule Finalized!',
            message: `You finalized "${poll.title}" at ${finalTime}.`,
            link: `/dashboard/groups/${poll.id}`
        }];

        // Logic cũ: tìm user ID từ tên trong bảng Participant (Vẫn giữ logic này vì bạn yêu cầu)
        if (poll.participants.length > 0) {
            const allUsers = await prisma.user.findMany();
            // Lấy danh sách tên từ bảng con
            const participantNames = poll.participants.map(p => p.name); 

            const matchedUsers = allUsers.filter(u => {
                const fullName = `${u.firstName} ${u.lastName}`;
                return participantNames.includes(fullName);
            });

            matchedUsers.forEach(u => {
                notificationsData.push({
                    recipientId: u.id,
                    type: 'finalize',
                    title: 'Schedule Finalized!',
                    message: `Host has finalized "${poll.title}" at ${finalTime}.`,
                    link: `/dashboard/groups/${poll.id}`
                });
            });
        }

        if(notificationsData.length > 0) {
            await prisma.notification.createMany({ data: notificationsData });
        }

        // Trả về kết quả
        const finalPoll = await prisma.poll.findUnique({
            where: { id },
            include: { participants: true, votes: true }
        });
        
        res.json(formatPollResponse(finalPoll)); 
    } catch (error) {
        console.error("Finalize Error:", error);
        res.status(500).json({ message: error.message });
    }
};