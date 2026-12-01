const express = require("express");
const borrowController = require("../controllers/borrow.controller");
const { verifyToken, requireReader, requireStaff } = require("../middlewares/auth.middleware");

const router = express.Router();

// Yêu cầu đăng nhập cho toàn bộ API Mượn - Trả
router.use(verifyToken);

// Độc giả (USER)
router.post("/", requireReader, borrowController.create);
router.get("/my", requireReader, borrowController.getMyBorrows);
router.patch("/:id/cancel", requireReader, borrowController.cancel);
router.patch("/:id/extend", requireReader, borrowController.extend);

// Thủ thư / Quản trị viên (STAFF / ADMIN)
router.get("/", requireStaff, borrowController.getAllBorrows);
router.patch("/:id/approve", requireStaff, borrowController.approve);
router.patch("/:id/reject", requireStaff, borrowController.reject);
router.patch("/:id/handover", requireStaff, borrowController.handover);
router.patch("/:id/return", requireStaff, borrowController.returnBook);
router.patch("/:id/lost", requireStaff, borrowController.reportLost);

module.exports = router;
