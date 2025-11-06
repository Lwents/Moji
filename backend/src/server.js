import express from "express";
import http from "http";
import dotenv from "dotenv";
import cookieParser from "cookie-parser";
import cors from "cors";
import { connectDB } from "./libs/db.js";
import authRoute from "./router/authRoute.js";
import userRoute from "./router/userRoute.js";
import conversationRoute from "./router/conversationRoute.js";
import messageRoute from "./router/messageRoute.js";
import { protectedRoute } from "./middlewares/authMiddleware.js";
import { initSocket } from "./libs/socket.js";

dotenv.config();

const app = express();
const server = http.createServer(app);
const PORT = process.env.PORT || 5001;

// Middleware
app.use(express.json());
app.use(cookieParser());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
// puhlic routers
app.use("/api/auth", authRoute);
// private routers
app.use(protectedRoute);
app.use("/api/user", userRoute);
app.use("/api/conversations", conversationRoute);
app.use("/api/messages", messageRoute);

connectDB().then(() => {
  initSocket(server);
  server.listen(PORT, () => {
    console.log(`Server bắt đầu trên cổng ${PORT}`);
  });
});
