const fs = require("fs");
const path = require("path");
const multer = require("multer");
const ApiError = require("../utils/api-error");

const UPLOAD_DIR = path.join(__dirname, "..", "..", "uploads");
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".gif"]);

if (!fs.existsSync(UPLOAD_DIR)) {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, UPLOAD_DIR);
    },
    filename: (req, file, cb) => {
        const ext = path.extname(file.originalname || "").toLowerCase() || ".jpg";
        const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e6)}`;
        cb(null, `book-${uniqueSuffix}${ext}`);
    },
});

const fileFilter = (req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    if (ALLOWED_MIME_TYPES.has(file.mimetype) && ALLOWED_EXTENSIONS.has(ext)) {
        return cb(null, true);
    }
    return cb(new ApiError(400, "Chỉ hỗ trợ tải lên tệp hình ảnh (JPG, PNG, WEBP, GIF)"));
};

const upload = multer({
    storage,
    fileFilter,
    limits: {
        fileSize: 5 * 1024 * 1024, // Giới hạn tối đa 5MB
    },
});

const uploadBookCover = upload.single("HinhAnh");

// Xóa tệp ảnh cục bộ khi cập nhật ảnh mới hoặc khi dữ liệu tạo/sửa sách bị lỗi
function removeLocalFile(relativePath) {
    if (!relativePath || typeof relativePath !== "string") return;
    if (!relativePath.startsWith("/uploads/")) return;

    const filename = path.basename(relativePath);
    if (!filename || filename === ".gitkeep") return;

    const fullPath = path.join(UPLOAD_DIR, filename);
    if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
    }
}

module.exports = {
    uploadBookCover,
    removeLocalFile,
};
