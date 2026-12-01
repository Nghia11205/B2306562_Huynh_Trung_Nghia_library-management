const express = require("express");
const statsController = require("../controllers/stats.controller");
const { verifyToken, requireStaff } = require("../middlewares/auth.middleware");

const router = express.Router();

// Thủ thư / Quản trị viên xem Dashboard thống kê tổng quan
router.get("/overview", verifyToken, requireStaff, statsController.getOverview);

module.exports = router;
