const express = require("express");
const notificationController = require("../controllers/notification.controller");
const { verifyToken } = require("../middlewares/auth.middleware");

const router = express.Router();

// Toàn bộ API thông báo yêu cầu đăng nhập
router.use(verifyToken);

router.get("/", notificationController.getMyNotifications);
router.patch("/read-all", notificationController.markAllAsRead);
router.patch("/:id/read", notificationController.markAsRead);

module.exports = router;
