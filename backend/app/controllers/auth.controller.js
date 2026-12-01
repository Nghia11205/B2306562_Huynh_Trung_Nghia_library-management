const authService = require("../services/auth.service");

exports.register = async (req, res, next) => {
    try {
        const result = await authService.registerReader(req.body);
        res.status(201).json(result);
    } catch (error) {
        next(error);
    }
};

exports.login = async (req, res, next) => {
    try {
        const result = await authService.loginReader(req.body);
        res.json(result);
    } catch (error) {
        next(error);
    }
};

exports.staffLogin = async (req, res, next) => {
    try {
        const result = await authService.loginStaff(req.body);
        res.json(result);
    } catch (error) {
        next(error);
    }
};

exports.getMe = async (req, res, next) => {
    try {
        const user = await authService.getCurrentUser(req.user);
        res.json({ user });
    } catch (error) {
        next(error);
    }
};

exports.updateProfile = async (req, res, next) => {
    try {
        const user = await authService.updateProfile(req.user, req.body);
        res.json({
            message: "Cập nhật thông tin cá nhân thành công",
            user,
        });
    } catch (error) {
        next(error);
    }
};

exports.changePassword = async (req, res, next) => {
    try {
        const result = await authService.changePassword(req.user, req.body);
        res.json(result);
    } catch (error) {
        next(error);
    }
};
