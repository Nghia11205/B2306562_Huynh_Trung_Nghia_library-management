const categoryService = require("../services/category.service");

exports.getAll = async (req, res, next) => {
    try {
        const categories = await categoryService.findAll(req.query);
        res.json({ categories });
    } catch (error) {
        next(error);
    }
};

exports.getOne = async (req, res, next) => {
    try {
        const category = await categoryService.findByIdOrCode(req.params.id);
        res.json({ category });
    } catch (error) {
        next(error);
    }
};

exports.create = async (req, res, next) => {
    try {
        const category = await categoryService.create(req.body);
        res.status(201).json({
            message: "Thêm thể loại thành công",
            category,
        });
    } catch (error) {
        next(error);
    }
};

exports.update = async (req, res, next) => {
    try {
        const category = await categoryService.update(req.params.id, req.body);
        res.json({
            message: "Cập nhật thể loại thành công",
            category,
        });
    } catch (error) {
        next(error);
    }
};

exports.remove = async (req, res, next) => {
    try {
        const result = await categoryService.remove(req.params.id);
        res.json(result);
    } catch (error) {
        next(error);
    }
};
