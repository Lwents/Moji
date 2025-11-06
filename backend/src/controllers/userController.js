import User from "../models/User.js";

export const authMe = async (req, res) => {
  try {
    const user = req.user; // lấy từ authMiddleware
    return res.status(200).json({ user });
  } catch (error) {
    console.error("Lỗi khi gọi authMe", error);
    return res.status(500).json({ message: "lỗi hệ thống" });
  }
};

export const listUsers = async (_req, res) => {
  try {
    const currentUserId = _req.user._id;

    const users = await User.find({ _id: { $ne: currentUserId } })
      .select("username displayName email avatarUrl")
      .lean();

    return res.status(200).json({ users });
  } catch (error) {
    console.error("Lỗi khi gọi listUsers", error);
    return res.status(500).json({ message: "lỗi hệ thống" });
  }
};

export const test = async (_req, res) => res.sendStatus(204);
