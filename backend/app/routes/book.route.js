const express = require("express");
const bookController = require("../controllers/book.controller");
const { verifyToken, requireStaff } = require("../middlewares/auth.middleware");
const { uploadBookCover } = require("../middlewares/upload.middleware");
const reviewRouter = require("./review.route");

const router = express.Router();

// Lồng router đánh giá theo đầu sách: /api/books/:maSach/reviews
router.use("/:maSach/reviews", reviewRouter);

// Công khai: Tra cứu danh sách (lọc, phân trang) & xem chi tiết sách
router.get("/", bookController.getAll);
router.get("/:id", bookController.getOne);

// Thủ thư / Quản trị viên: Thêm, sửa (kèm upload ảnh bìa) và xóa mềm sách
router.post("/", verifyToken, requireStaff, uploadBookCover, bookController.create);
router.put("/:id", verifyToken, requireStaff, uploadBookCover, bookController.update);
router.delete("/:id", verifyToken, requireStaff, bookController.remove);

module.exports = router;
