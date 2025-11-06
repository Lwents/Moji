import mongoose from "mongoose";
import Conversation from "../models/Conversation.js";
import Message from "../models/Message.js";
import { emitToUser } from "../libs/socket.js";

const populateMessage = (messageId) =>
  Message.findById(messageId)
    .populate("sender", "username displayName email avatarUrl")
    .lean();

const populateConversation = (conversationId) =>
  Conversation.findById(conversationId)
    .populate("participants", "username displayName email avatarUrl")
    .populate({
      path: "lastMessage",
      populate: {
        path: "sender",
        select: "username displayName email avatarUrl",
      },
    })
    .lean();

const ensureConversation = async (senderId, { conversationId, receiverId }) => {
  if (conversationId) {
    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      throw Object.assign(new Error("conversation_not_found"), {
        statusCode: 404,
      });
    }
    const isParticipant = conversation.participants.some((participant) =>
      participant.equals(senderId)
    );
    if (!isParticipant) {
      throw Object.assign(new Error("forbidden_conversation"), {
        statusCode: 403,
      });
    }
    return conversation;
  }

  if (!receiverId || !mongoose.Types.ObjectId.isValid(receiverId)) {
    throw Object.assign(new Error("invalid_receiver"), { statusCode: 400 });
  }

  let conversation = await Conversation.findOne({
    participants: { $size: 2, $all: [senderId, receiverId] },
  });

  if (!conversation) {
    conversation = await Conversation.create({
      participants: [senderId, receiverId],
      lastMessageAt: new Date(),
    });
  }

  return conversation;
};

export const sendMessage = async (req, res) => {
  try {
    const senderId = req.user._id;
    const { conversationId, receiverId, content } = req.body;

    if (!content?.trim()) {
      return res
        .status(400)
        .json({ message: "Nội dung tin nhắn không được để trống" });
    }

    let conversation;
    try {
      conversation = await ensureConversation(senderId, {
        conversationId,
        receiverId,
      });
    } catch (error) {
      const status = error.statusCode ?? 500;
      if (status === 500) {
        console.error("Lỗi khi ensureConversation", error);
      }
      return res
        .status(status)
        .json({ message: "Không thể gửi tin nhắn", code: error.message });
    }

    const message = await Message.create({
      conversation: conversation._id,
      sender: senderId,
      content: content.trim(),
      readBy: [senderId],
    });

    conversation.lastMessage = message._id;
    conversation.lastMessageAt = message.createdAt;
    await conversation.save();

    const [populatedMessage, populatedConversation] = await Promise.all([
      populateMessage(message._id),
      populateConversation(conversation._id),
    ]);

    const payload = {
      conversation: populatedConversation,
      message: {
        ...populatedMessage,
        conversation: conversation._id,
      },
    };

    conversation.participants.forEach((participantId) => {
      emitToUser(participantId, "conversation:updated", payload);
    });

    return res.status(201).json(payload);
  } catch (error) {
    console.error("Lỗi khi gọi sendMessage", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};

export const getMessages = async (req, res) => {
  try {
    const userId = req.user._id;
    const { conversationId } = req.params;

    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
      return res.status(400).json({ message: "Conversation không hợp lệ" });
    }

    const conversation = await Conversation.findById(conversationId);
    if (!conversation) {
      return res.status(404).json({ message: "Không tìm thấy cuộc trò chuyện" });
    }

    const isParticipant = conversation.participants.some((participant) =>
      participant.equals(userId)
    );

    if (!isParticipant) {
      return res
        .status(403)
        .json({ message: "Bạn không có quyền xem cuộc trò chuyện này" });
    }

    const messages = await Message.find({ conversation: conversationId })
      .sort({ createdAt: 1 })
      .populate("sender", "username displayName email avatarUrl")
      .lean();

    return res.status(200).json({ messages });
  } catch (error) {
    console.error("Lỗi khi gọi getMessages", error);
    return res.status(500).json({ message: "Lỗi hệ thống" });
  }
};
