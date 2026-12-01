const express = require("express");
const userController = require("../controllers/user.controller");
const { verifyToken, requireAdmin } = require("../middlewares/auth.middleware");

const router = express.Router();

// Chỉ Quản trị viên (ADMIN) mới được quản lý tài khoản độc giả & nhân viên
router.use(verifyToken, requireAdmin);

router.get("/readers", userController.getReaders);
router.patch("/readers/:id/status", userController.updateReaderStatus);
router.patch("/readers/:id/unblacklist", userController.unblacklistReader);

router.get("/staffs", userController.getStaffs);
router.post("/staffs", userController.createStaff);
router.patch("/staffs/:id/status", userController.updateStaffStatus);

module.exports = router;
