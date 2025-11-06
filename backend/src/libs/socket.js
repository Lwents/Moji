import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

let ioInstance = null;
const onlineUsers = new Map();

export const initSocket = (server) => {
  ioInstance = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL,
      credentials: true,
    },
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token || socket.handshake.headers?.token;

      if (!token) {
        return next(new Error("UNAUTHORIZED"));
      }

      const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);

      const user = await User.findById(decoded.userId).select(
        "username displayName email avatarUrl"
      );

      if (!user) {
        return next(new Error("UNAUTHORIZED"));
      }

      socket.data.user = user;
      return next();
    } catch (error) {
      console.error("Lỗi khi xác thực socket", error);
      return next(new Error("UNAUTHORIZED"));
    }
  });

  ioInstance.on("connection", (socket) => {
    const userId = socket.data.user._id.toString();

    onlineUsers.set(userId, socket.id);

    socket.emit("presence:initial", {
      onlineUsers: Array.from(onlineUsers.keys()),
    });
    socket.broadcast.emit("presence:update", {
      userId,
      status: "online",
    });

    socket.on("disconnect", () => {
      onlineUsers.delete(userId);
      socket.broadcast.emit("presence:update", {
        userId,
        status: "offline",
      });
    });
  });
};

export const getIO = () => {
  if (!ioInstance) {
    throw new Error("Socket.io chưa được khởi tạo");
  }

  return ioInstance;
};

export const emitToUser = (userId, event, payload) => {
  if (!ioInstance) {
    return;
  }
  const targetId = (userId ?? "").toString();
  const socketId = onlineUsers.get(targetId);
  if (socketId) {
    ioInstance.to(socketId).emit(event, payload);
  }
};

export const getOnlineUsers = () => Array.from(onlineUsers.keys());
