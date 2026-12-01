const publisherService = require("../services/publisher.service");

exports.getAll = async (req, res, next) => {
    try {
        const publishers = await publisherService.findAll(req.query);
        res.json({ publishers });
    } catch (error) {
        next(error);
    }
};

exports.getOne = async (req, res, next) => {
    try {
        const publisher = await publisherService.findByIdOrCode(req.params.id);
        res.json({ publisher });
    } catch (error) {
        next(error);
    }
};

exports.create = async (req, res, next) => {
    try {
        const publisher = await publisherService.create(req.body);
        res.status(201).json({
            message: "Thêm nhà xuất bản thành công",
            publisher,
        });
    } catch (error) {
        next(error);
    }
};

exports.update = async (req, res, next) => {
    try {
        const publisher = await publisherService.update(req.params.id, req.body);
        res.json({
            message: "Cập nhật nhà xuất bản thành công",
            publisher,
        });
    } catch (error) {
        next(error);
    }
};

exports.remove = async (req, res, next) => {
    try {
        const result = await publisherService.remove(req.params.id);
        res.json(result);
    } catch (error) {
        next(error);
    }
};
