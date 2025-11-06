import bcrypt from "bcrypt";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import Session from "../models/Session.js";
import User from "../models/User.js";

const ACCESS_TOKEN_TTL = "15m";
const REFRESH_TOKEN_TTL = 14 * 24 * 60 * 60 * 1000; // 14 ngày
const REFRESH_TOKEN_COOKIE = "refreshToken";
const isProduction = process.env.NODE_ENV === "production";

const refreshCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  path: "/",
};

const hashToken = (token) =>
  crypto.createHash("sha512").update(token).digest("hex");

const createAccessToken = (userId) => {
  const secret = process.env.ACCESS_TOKEN_SECRET;
  if (!secret) {
    throw new Error("ACCESS_TOKEN_SECRET chưa được cấu hình.");
  }
  return jwt.sign({ userId }, secret, {
    expiresIn: ACCESS_TOKEN_TTL,
  });
};

const setRefreshTokenCookie = (res, token) => {
  res.cookie(REFRESH_TOKEN_COOKIE, token, {
    ...refreshCookieOptions,
    maxAge: REFRESH_TOKEN_TTL,
  });
};

const clearRefreshTokenCookie = (res) => {
  res.clearCookie(REFRESH_TOKEN_COOKIE, refreshCookieOptions);
};

export const signUp = async (req, res) => {
  try {
    const { username, password, email, firstName, lastName } = req.body ?? {};

    if (
      !username?.trim() ||
      !password?.trim() ||
      !email?.trim() ||
      !firstName?.trim() ||
      !lastName?.trim()
    ) {
      return res
        .status(400)
        .json({ message: "Vui lòng cung cấp đầy đủ thông tin bắt buộc." });
    }

    const normalizedUsername = username.trim().toLowerCase();
    const normalizedEmail = email.trim().toLowerCase();

    const existingUser = await User.findOne({
      $or: [{ username: normalizedUsername }, { email: normalizedEmail }],
    });

    if (existingUser) {
      return res
        .status(409)
        .json({ message: "Tên đăng nhập hoặc email đã được sử dụng." });
    }

    const hashedPassword = await bcrypt.hash(password.trim(), 12);

    await User.create({
      username: normalizedUsername,
      hashedPassword,
      email: normalizedEmail,
      displayName: `${firstName.trim()} ${lastName.trim()}`.trim(),
    });

    return res
      .status(201)
      .json({ message: "Đăng ký thành công! Hãy đăng nhập để tiếp tục." });
  } catch (error) {
    if (error?.code === 11000) {
      return res
        .status(409)
        .json({ message: "Tên đăng nhập hoặc email đã được sử dụng." });
    }
    console.error("Lỗi khi gọi signUp", error);
    return res
      .status(500)
      .json({ message: "Hệ thống gặp sự cố, vui lòng thử lại." });
  }
};

export const signIn = async (req, res) => {
  try {
    const { username, password } = req.body ?? {};

    if (!username?.trim() || !password?.trim()) {
      return res
        .status(400)
        .json({ message: "Vui lòng nhập tên đăng nhập và mật khẩu." });
    }

    const user = await User.findOne({
      username: username.trim().toLowerCase(),
    });

    if (!user) {
      return res
        .status(401)
        .json({ message: "Thông tin đăng nhập không chính xác." });
    }

    const passwordCorrect = await bcrypt.compare(
      password.trim(),
      user.hashedPassword
    );

    if (!passwordCorrect) {
      return res
        .status(401)
        .json({ message: "Thông tin đăng nhập không chính xác." });
    }

    const refreshToken = crypto.randomBytes(64).toString("hex");
    const hashedRefreshToken = hashToken(refreshToken);

    await Session.create({
      userId: user._id,
      refreshToken: hashedRefreshToken,
      expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL),
    });

    setRefreshTokenCookie(res, refreshToken);

    const accessToken = createAccessToken(user._id);

    return res.status(200).json({
      message: "Đăng nhập thành công.",
      accessToken,
    });
  } catch (error) {
    console.error("Lỗi khi gọi signIn", error);
    return res.status(500).json({ message: "Hệ thống gặp sự cố, vui lòng thử lại." });
  }
};

export const signOut = async (req, res) => {
  try {
    const token = req.cookies?.[REFRESH_TOKEN_COOKIE];

    if (token) {
      const hashedToken = hashToken(token);
      await Session.deleteOne({ refreshToken: hashedToken });
    }

    clearRefreshTokenCookie(res);

    return res.sendStatus(204);
  } catch (error) {
    console.error("Lỗi khi gọi signOut", error);
    return res.status(500).json({ message: "Hệ thống gặp sự cố, vui lòng thử lại." });
  }
};

export const refreshToken = async (req, res) => {
  try {
    const token = req.cookies?.[REFRESH_TOKEN_COOKIE];

    if (!token) {
      return res
        .status(401)
        .json({ message: "Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại." });
    }

    const hashedToken = hashToken(token);
    const session = await Session.findOne({ refreshToken: hashedToken });

    if (!session) {
      clearRefreshTokenCookie(res);
      return res
        .status(401)
        .json({ message: "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại." });
    }

    if (session.expiresAt < new Date()) {
      await Session.deleteOne({ _id: session._id });
      clearRefreshTokenCookie(res);
      return res
        .status(401)
        .json({ message: "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại." });
    }

    const user = await User.findById(session.userId).select("_id");
    if (!user) {
      await Session.deleteOne({ _id: session._id });
      clearRefreshTokenCookie(res);
      return res
        .status(401)
        .json({ message: "Phiên đăng nhập không hợp lệ, vui lòng đăng nhập lại." });
    }

    const newRefreshToken = crypto.randomBytes(64).toString("hex");
    session.refreshToken = hashToken(newRefreshToken);
    session.expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL);
    await session.save();

    setRefreshTokenCookie(res, newRefreshToken);

    const accessToken = createAccessToken(user._id);

    return res.status(200).json({ accessToken });
  } catch (error) {
    console.error("Lỗi khi gọi refreshToken", error);
    return res.status(500).json({ message: "Hệ thống gặp sự cố, vui lòng thử lại." });
  }
};
