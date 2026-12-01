const express = require("express");
const publisherController = require("../controllers/publisher.controller");
const { verifyToken, requireStaff } = require("../middlewares/auth.middleware");

const router = express.Router();

// Công khai: Xem danh sách và chi tiết nhà xuất bản
router.get("/", publisherController.getAll);
router.get("/:id", publisherController.getOne);

// Thủ thư / Quản trị viên: Thêm, sửa, xóa nhà xuất bản
router.post("/", verifyToken, requireStaff, publisherController.create);
router.put("/:id", verifyToken, requireStaff, publisherController.update);
router.delete("/:id", verifyToken, requireStaff, publisherController.remove);

module.exports = router;
