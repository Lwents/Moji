import jwt from "jsonwebtoken";
import User from "../models/User.js";

export const protectedRoute = async (req, res, next) => {
  try {
    const authHeader = req.headers["authorization"];
    const token = authHeader && authHeader.split(" ")[1];

    if (!token) {
      return res
        .status(401)
        .json({ message: "Phiên truy cập không hợp lệ, vui lòng đăng nhập lại." });
    }

    const secret = process.env.ACCESS_TOKEN_SECRET;
    if (!secret) {
      console.error("ACCESS_TOKEN_SECRET chưa được cấu hình.");
      return res
        .status(500)
        .json({ message: "Cấu hình hệ thống thiếu khóa bảo mật." });
    }

    let decoded;
    try {
      decoded = jwt.verify(token, secret);
    } catch (error) {
      const errorMessage =
        error?.name === "TokenExpiredError"
          ? "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại."
          : "Access token không hợp lệ.";
      return res.status(401).json({ message: errorMessage });
    }

    const user = await User.findById(decoded.userId).select("-hashedPassword");

    if (!user) {
      return res
        .status(401)
        .json({ message: "Tài khoản không còn tồn tại, vui lòng đăng nhập lại." });
    }

    req.user = user;
    return next();
  } catch (error) {
    console.error("Lỗi khi xác minh JWT trong authMiddleware", error);
    return res.status(500).json({ message: "Hệ thống gặp sự cố, vui lòng thử lại." });
  }
};
