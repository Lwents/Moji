import Conversation from "../models/Conversation.js";

export const getConversations = async (req, res) => {
  try {
    const userId = req.user._id;

    const conversations = await Conversation.find({
      participants: userId,
    })
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .populate({
        path: "participants",
        select: "username displayName avatarUrl email",
      })
      .populate({
        path: "lastMessage",
        populate: {
          path: "sender",
          select: "username displayName avatarUrl email",
        },
      })
      .lean();

    return res.status(200).json({ conversations });
  } catch (error) {
    console.error("Lỗi khi gọi getConversations", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
