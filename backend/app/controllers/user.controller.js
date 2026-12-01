const userService = require("../services/user.service");

exports.getReaders = async (req, res, next) => {
    try {
        const result = await userService.getReaders(req.query);
        res.json(result);
    } catch (error) {
        next(error);
    }
};

exports.updateReaderStatus = async (req, res, next) => {
    try {
        const reader = await userService.updateReaderStatus(req.params.id, req.body);
        res.json({
            message: "Cập nhật trạng thái độc giả thành công",
            reader,
        });
    } catch (error) {
        next(error);
    }
};

exports.unblacklistReader = async (req, res, next) => {
    try {
        const reader = await userService.unblacklistReader(req.params.id, req.body);
        res.json({
            message: "Đã gỡ độc giả khỏi danh sách đen",
            reader,
        });
    } catch (error) {
        next(error);
    }
};

exports.getStaffs = async (req, res, next) => {
    try {
        const staffs = await userService.getStaffs(req.query);
        res.json({ staffs });
    } catch (error) {
        next(error);
    }
};

exports.createStaff = async (req, res, next) => {
    try {
        const staff = await userService.createStaff(req.body);
        res.status(201).json({
            message: "Tạo tài khoản nhân viên thành công",
            staff,
        });
    } catch (error) {
        next(error);
    }
};

exports.updateStaffStatus = async (req, res, next) => {
    try {
        const staff = await userService.updateStaffStatus(req.user, req.params.id, req.body);
        res.json({
            message: "Cập nhật trạng thái nhân viên thành công",
            staff,
        });
    } catch (error) {
        next(error);
    }
};
