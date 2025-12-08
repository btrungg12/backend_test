const Poll = require('../models/Poll');
const Notification = require('../models/Notification'); 
const User = require('../models/User'); // Cần import User để tìm người nhận

// 1. Lấy danh sách Poll
exports.getPolls = async (req, res) => {
  try {
    const myName = `${req.user.firstName} ${req.user.lastName}`;
    const polls = await Poll.find({
        $or: [
            { user: req.user._id },       
            { participants: myName }      
        ]
    }).sort({ createdAt: -1 });
    
    const pollsWithStats = polls.map(poll => {
        const totalInvited = poll.participants ? poll.participants.length : 0;
        const totalParticipants = totalInvited + 1; 
        const votedCount = poll.votes ? poll.votes.length : 0;
        const pollObj = poll.toObject();
        pollObj.responses = `${votedCount} / ${totalParticipants} submitted`;
        return pollObj;
    });

    res.json(pollsWithStats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
};

// 2. Tạo Poll mới (CÓ TẠO THÔNG BÁO MỜI HỌP)
exports.createPoll = async (req, res) => {
  try {
    // Nhận thêm invitedIds từ frontend
    const { title, description, timezone, startDate, endDate, timeWindow, participants, host, invitedIds } = req.body;
    
    if (!startDate || !endDate) return res.status(400).json({ message: 'Start/End date required.' });

    const total = (participants ? participants.length : 0) + 1;
    
    const newPoll = new Poll({
        title, description, timezone, startDate, endDate, timeWindow, 
        status: 'Open', votes: [], responses: `0 / ${total} submitted`,
        host, participants, user: req.user._id 
    });
    const savedPoll = await newPoll.save();

    // --- LOGIC TẠO THÔNG BÁO MỜI (INVITE) ---
    if (invitedIds && invitedIds.length > 0) {
        const notifications = invitedIds.map(userId => ({
            recipient: userId, // Gửi cho từng người được tag
            sender: req.user._id,
            type: 'invite',
            title: 'New Poll Invitation',
            message: `${host} has invited you to vote on "${title}".`,
            link: `/dashboard/groups/${savedPoll._id}`, // Link bấm vào là tới trang Vote
            isRead: false
        }));
        
        await Notification.insertMany(notifications);
    }
    // ----------------------------------------

    res.status(201).json(savedPoll);
  } catch (error) { 
    console.error("Lỗi tạo poll:", error);
    res.status(400).json({ message: error.message }); 
  }
};

// 3. Xóa Poll
exports.deletePoll = async (req, res) => {
  try {
    const poll = await Poll.findById(req.params.id);
    if (!poll) return res.status(404).json({ message: 'Poll not found' });
    if (poll.user.toString() !== req.user._id.toString()) return res.status(401).json({ message: 'Not authorized' });
    await Poll.findByIdAndDelete(req.params.id);
    res.json({ message: 'Poll deleted' });
  } catch (error) { res.status(500).json({ message: error.message }); }
};

// 4. Lấy chi tiết
exports.getPollById = async (req, res) => {
  try {
    const poll = await Poll.findById(req.params.id);
    if (!poll) return res.status(404).json({ message: 'Poll not found' });
    res.json(poll);
  } catch (error) { res.status(500).json({ message: error.message }); }
};

// 5. Submit Vote (BẮT BUỘC ĐĂNG NHẬP)
exports.submitVote = async (req, res) => {
  try {
    const { id } = req.params;
    const { voter, slots } = req.body;

    const poll = await Poll.findById(id);
    if (!poll) return res.status(404).json({ message: 'Poll not found' });
    if (poll.status === 'Closed') return res.status(403).json({ message: 'Closed.' });

    // Update vote
    const existingVoteIndex = poll.votes.findIndex(v => v.voter === voter);
    if (existingVoteIndex !== -1) {
        poll.votes[existingVoteIndex].slots = slots; 
    } else {
        poll.votes.push({ voter, slots }); 
    }

    const total = (poll.participants ? poll.participants.length : 0) + 1;
    poll.responses = `${poll.votes.length} / ${total} submitted`;
    
    await poll.save();

    // --- TẠO THÔNG BÁO (Giờ đã an toàn vì có req.user) ---
    // Nếu người vote KHÔNG PHẢI là chủ poll
    if (poll.user.toString() !== req.user._id.toString()) {
        await Notification.create({
            recipient: poll.user, 
            sender: req.user._id, // Lấy ID người đang đăng nhập
            type: 'system',       
            title: 'New Vote Received',
            message: `${voter} just voted on your poll "${poll.title}".`,
            link: `/dashboard/groups/${poll._id}`,
            isRead: false
        });
    }
    // -----------------------------------------------------

    res.json(poll);
  } catch (error) { 
      console.error("Submit Vote Error:", error);
      res.status(500).json({ message: error.message }); 
  }
};
   
// 6. Join Poll
exports.joinPoll = async (req, res) => {
    try {
        const { id } = req.params;
        const { name } = req.body; 
        const poll = await Poll.findById(id);
        if (!poll) return res.status(404).json({ message: 'Poll not found' });
        if (!poll.participants.includes(name)) {
            poll.participants.push(name);
            const total = poll.participants.length + 1; 
            poll.responses = `${poll.votes.length} / ${total} submitted`;
            await poll.save();
        }
        res.json(poll);
    } catch (error) { res.status(500).json({ message: error.message }); }
};

// 7. Chốt lịch (Finalize Poll) - ĐÃ SỬA ĐỂ TÌM NGƯỜI NHẬN
exports.finalizePoll = async (req, res) => {
    try {
        const { id } = req.params;
        const { finalTime } = req.body; 
        
        const poll = await Poll.findById(id);
        if (!poll) return res.status(404).json({ message: 'Poll not found' });
        if (poll.user.toString() !== req.user._id.toString()) return res.status(401).json({ message: 'Not authorized' });

        poll.finalTime = finalTime;
        poll.status = 'Closed'; 
        await poll.save();

        // --- LOGIC TẠO THÔNG BÁO CHỐT LỊCH ---
        
        // 1. Gửi cho Host (Chắc chắn có ID)
        const notifications = [{
            recipient: req.user._id,
            type: 'finalize',
            title: 'Schedule Finalized!',
            message: `You finalized "${poll.title}" at ${finalTime}.`,
            link: `/dashboard/groups/${poll._id}`
        }];

        // 2. Cố gắng tìm ID của những người tham gia (dựa trên tên)
        // Vì DB hiện tại chỉ lưu tên, ta phải tìm ngược lại User có tên đó
        if (poll.participants && poll.participants.length > 0) {
            // Tách tên thành firstName, lastName để tìm (Tương đối)
            // Cách tốt nhất: Sau này nên lưu participantIds vào Poll Model
            
            // Tìm tất cả user có tên nằm trong danh sách participants
            // Lưu ý: Logic này giả định tên là "FirstName LastName"
            // Đây là giải pháp tạm thời, tốt nhất nên update schema Poll để lưu ID
            const users = await User.find({}); 
            
            const matchedUsers = users.filter(u => {
                const fullName = `${u.firstName} ${u.lastName}`;
                return poll.participants.includes(fullName);
            });

            matchedUsers.forEach(u => {
                notifications.push({
                    recipient: u._id,
                    type: 'finalize',
                    title: 'Schedule Finalized!',
                    message: `Host has finalized "${poll.title}" at ${finalTime}.`,
                    link: `/dashboard/groups/${poll._id}`
                });
            });
        }

        await Notification.insertMany(notifications);
        // ---------------------------------------

        res.json(poll); 
    } catch (error) {
        console.error("Finalize Error:", error);
        res.status(500).json({ message: error.message });
    }
};