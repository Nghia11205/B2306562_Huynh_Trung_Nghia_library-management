const express = require("express");
const jwt = require("jsonwebtoken");
const config = require("../config");
const reviewController = require("../controllers/review.controller");
const { verifyToken, requireReader } = require("../middlewares/auth.middleware");

const router = express.Router({ mergeParams: true });

// Cho phép khách vãng lai xem đánh giá, nhưng nếu đã đăng nhập sẽ trả thêm cờ canReview/hasReviewed
function optionalAuth(req, res, next) {
    const authHeader = req.headers.authorization || "";
    if (authHeader.startsWith("Bearer ")) {
        const token = authHeader.slice(7).trim();
        try {
            req.optionalUser = jwt.verify(token, config.jwt.secret);
        } catch (err) {
            req.optionalUser = null;
        }
    }
    next();
}

router.get("/", optionalAuth, reviewController.getByBook);
router.post("/", verifyToken, requireReader, reviewController.create);
router.delete("/:reviewId", verifyToken, reviewController.remove);

module.exports = router;
