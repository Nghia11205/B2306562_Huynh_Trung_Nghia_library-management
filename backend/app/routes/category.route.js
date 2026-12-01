const express = require("express");
const categoryController = require("../controllers/category.controller");
const { verifyToken, requireStaff } = require("../middlewares/auth.middleware");

const router = express.Router();

// Công khai: Xem danh sách và chi tiết thể loại
router.get("/", categoryController.getAll);
router.get("/:id", categoryController.getOne);

// Thủ thư / Quản trị viên: Thêm, sửa, xóa thể loại
router.post("/", verifyToken, requireStaff, categoryController.create);
router.put("/:id", verifyToken, requireStaff, categoryController.update);
router.delete("/:id", verifyToken, requireStaff, categoryController.remove);

module.exports = router;
