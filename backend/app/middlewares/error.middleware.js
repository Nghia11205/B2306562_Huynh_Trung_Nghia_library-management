const ApiError = require("../utils/api-error");

function notFoundHandler(req, res, next) {
    next(new ApiError(404, "Không tìm thấy đường dẫn yêu cầu"));
}

// Middleware xử lý lỗi tập trung cho toàn bộ ứng dụng Express
function errorHandler(err, req, res, next) {
    if (err instanceof ApiError) {
        return res.status(err.statusCode).json({
            message: err.message,
        });
    }

    if (err.name === "MulterError") {
        const message =
            err.code === "LIMIT_FILE_SIZE"
                ? "Kích thước tệp tải lên vượt quá giới hạn cho phép"
                : "Lỗi tải tệp lên máy chủ";
        return res.status(400).json({ message });
    }

    // Lỗi trùng khóa unique trong MongoDB (E11000)
    if (err.code === 11000) {
        const duplicateFields = err.keyValue ? Object.keys(err.keyValue).join(", ") : "dữ liệu";
        return res.status(409).json({
            message: `Dữ liệu bị trùng lặp: ${duplicateFields}`,
        });
    }

    if (err.name === "BSONError" || (err.message && err.message.includes("ObjectId"))) {
        return res.status(400).json({
            message: "Định dạng mã định danh không hợp lệ",
        });
    }

    console.error("[Server Error]", err);
    return res.status(err.statusCode || 500).json({
        message: err.message || "Lỗi máy chủ nội bộ",
    });
}

module.exports = {
    notFoundHandler,
    errorHandler,
};

