const express = require("express");
const authController = require("../controllers/auth.controller");
const { verifyToken } = require("../middlewares/auth.middleware");

const router = express.Router();

// Công khai: Đăng ký độc giả & Đăng nhập (Độc giả / Nhân viên)
router.post("/register", authController.register);
router.post("/login", authController.login);
router.post("/staff/login", authController.staffLogin);

// Cần đăng nhập (JWT)
router.get("/me", verifyToken, authController.getMe);
router.put("/profile", verifyToken, authController.updateProfile);
router.patch("/password", verifyToken, authController.changePassword);

module.exports = router;
