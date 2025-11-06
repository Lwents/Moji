import express from "express";
import { authMe, listUsers, test } from "../controllers/userController.js";
const router = express.Router();

router.get("/me", authMe);
router.get("/list", listUsers);

router.get("/test", test);
export default router;
