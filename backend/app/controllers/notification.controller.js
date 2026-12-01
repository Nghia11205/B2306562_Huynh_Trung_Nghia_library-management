const notificationService = require("../services/notification.service");

exports.getMyNotifications = async (req, res, next) => {
    try {
        const result = await notificationService.getMyNotifications(req.user, req.query);
        res.json(result);
    } catch (error) {
        next(error);
    }
};

exports.markAsRead = async (req, res, next) => {
    try {
        const result = await notificationService.markAsRead(req.user, req.params.id);
        res.json(result);
    } catch (error) {
        next(error);
    }
};

exports.markAllAsRead = async (req, res, next) => {
    try {
        const result = await notificationService.markAllAsRead(req.user);
        res.json(result);
    } catch (error) {
        next(error);
    }
};
