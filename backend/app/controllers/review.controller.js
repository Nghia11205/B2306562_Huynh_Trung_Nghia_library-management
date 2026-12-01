const reviewService = require("../services/review.service");

exports.getByBook = async (req, res, next) => {
    try {
        const result = await reviewService.getReviewsByBook(req.params.maSach, req.optionalUser);
        res.json(result);
    } catch (error) {
        next(error);
    }
};

exports.create = async (req, res, next) => {
    try {
        const result = await reviewService.createReview(req.user, req.params.maSach, req.body);
        res.status(201).json({
            message: "Gửi đánh giá sách thành công",
            ...result,
        });
    } catch (error) {
        next(error);
    }
};

exports.remove = async (req, res, next) => {
    try {
        const result = await reviewService.deleteReview(
            req.user,
            req.params.maSach,
            req.params.reviewId
        );
        res.json(result);
    } catch (error) {
        next(error);
    }
};
