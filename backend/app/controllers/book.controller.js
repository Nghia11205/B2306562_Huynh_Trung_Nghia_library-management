const bookService = require("../services/book.service");

exports.getAll = async (req, res, next) => {
    try {
        const result = await bookService.findAll(req.query);
        res.json(result);
    } catch (error) {
        next(error);
    }
};

exports.getOne = async (req, res, next) => {
    try {
        const book = await bookService.findByIdOrCode(req.params.id);
        res.json({ book });
    } catch (error) {
        next(error);
    }
};

exports.create = async (req, res, next) => {
    try {
        const book = await bookService.create(req.body, req.file);
        res.status(201).json({
            message: "Thêm đầu sách thành công",
            book,
        });
    } catch (error) {
        next(error);
    }
};

exports.update = async (req, res, next) => {
    try {
        const book = await bookService.update(req.params.id, req.body, req.file);
        res.json({
            message: "Cập nhật đầu sách thành công",
            book,
        });
    } catch (error) {
        next(error);
    }
};

exports.remove = async (req, res, next) => {
    try {
        const result = await bookService.softDelete(req.params.id);
        res.json(result);
    } catch (error) {
        next(error);
    }
};
