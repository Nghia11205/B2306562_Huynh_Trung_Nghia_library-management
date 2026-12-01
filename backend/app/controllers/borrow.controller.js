const borrowService = require("../services/borrow.service");

exports.create = async (req, res, next) => {
    try {
        const borrows = await borrowService.createBorrows(req.user, req.body);
        res.status(201).json({
            message: "Gửi yêu cầu mượn sách thành công",
            borrows,
        });
    } catch (error) {
        next(error);
    }
};

exports.getMyBorrows = async (req, res, next) => {
    try {
        const result = await borrowService.getMyBorrows(req.user, req.query);
        res.json(result);
    } catch (error) {
        next(error);
    }
};

exports.getAllBorrows = async (req, res, next) => {
    try {
        const result = await borrowService.getAllBorrows(req.query);
        res.json(result);
    } catch (error) {
        next(error);
    }
};

exports.approve = async (req, res, next) => {
    try {
        const borrow = await borrowService.approveBorrow(req.user, req.params.id);
        res.json({
            message: "Đã duyệt yêu cầu mượn sách",
            borrow,
        });
    } catch (error) {
        next(error);
    }
};

exports.reject = async (req, res, next) => {
    try {
        const borrow = await borrowService.rejectBorrow(req.user, req.params.id, req.body);
        res.json({
            message: "Đã từ chối yêu cầu mượn sách",
            borrow,
        });
    } catch (error) {
        next(error);
    }
};

exports.handover = async (req, res, next) => {
    try {
        const borrow = await borrowService.handoverBorrow(req.user, req.params.id);
        res.json({
            message: "Đã xác nhận bàn giao sách cho độc giả",
            borrow,
        });
    } catch (error) {
        next(error);
    }
};

exports.returnBook = async (req, res, next) => {
    try {
        const result = await borrowService.returnBorrow(req.user, req.params.id, req.body);
        res.json({
            message: "Đã xác nhận trả sách",
            ...result,
        });
    } catch (error) {
        next(error);
    }
};

exports.reportLost = async (req, res, next) => {
    try {
        const result = await borrowService.reportLostBorrow(req.user, req.params.id, req.body);
        res.json({
            message: "Đã ghi nhận sự cố mất sách",
            ...result,
        });
    } catch (error) {
        next(error);
    }
};

exports.cancel = async (req, res, next) => {
    try {
        const borrow = await borrowService.cancelBorrow(req.user, req.params.id);
        res.json({
            message: "Đã hủy phiếu mượn sách",
            borrow,
        });
    } catch (error) {
        next(error);
    }
};

exports.extend = async (req, res, next) => {
    try {
        const borrow = await borrowService.extendBorrow(req.user, req.params.id);
        res.json({
            message: "Gia hạn mượn sách thành công (+7 ngày)",
            borrow,
        });
    } catch (error) {
        next(error);
    }
};
