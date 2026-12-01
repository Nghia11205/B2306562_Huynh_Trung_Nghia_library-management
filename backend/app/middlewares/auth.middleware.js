const jwt = require("jsonwebtoken");
const config = require("../config");
const ApiError = require("../utils/api-error");
const MongoDB = require("../utils/mongodb.util");

/**
 * Xác thực JWT từ header Authorization: Bearer <token>.
 * Kiểm tra trạng thái tài khoản trực tiếp trong MongoDB để chặn ngay nếu tài khoản bị khóa.
 */
async function verifyToken(req, res, next) {
    try {
        const authHeader = req.headers.authorization || "";
        if (!authHeader.startsWith("Bearer ")) {
            return next(new ApiError(401, "Vui lòng đăng nhập để tiếp tục"));
        }

        const token = authHeader.slice(7).trim();
        if (!token) {
            return next(new ApiError(401, "Vui lòng đăng nhập để tiếp tục"));
        }

        let decoded;
        try {
            decoded = jwt.verify(token, config.jwt.secret);
        } catch (err) {
            return next(new ApiError(401, "Phiên đăng nhập không hợp lệ hoặc đã hết hạn"));
        }

        const db = MongoDB.getDb();

        if (decoded.userType === "DOCGIA") {
            const reader = await db.collection("docgia").findOne({ MaDocGia: decoded.code });
            if (!reader) {
                return next(new ApiError(401, "Tài khoản không tồn tại"));
            }
            if (reader.TrangThai === "BiKhoa") {
                return next(new ApiError(403, "Tài khoản của bạn đã bị khóa"));
            }

            req.user = {
                id: reader._id.toString(),
                code: reader.MaDocGia,
                role: "USER",
                userType: "DOCGIA",
                trangThai: reader.TrangThai,
                hoTen: `${reader.HoLot || ""} ${reader.Ten || ""}`.trim(),
            };
            return next();
        }

        if (decoded.userType === "NHANVIEN") {
            const staff = await db.collection("nhanvien").findOne({ MSNV: decoded.code });
            if (!staff) {
                return next(new ApiError(401, "Tài khoản không tồn tại"));
            }
            if (staff.TrangThai === "BiKhoa") {
                return next(new ApiError(403, "Tài khoản của bạn đã bị khóa"));
            }

            req.user = {
                id: staff._id.toString(),
                code: staff.MSNV,
                role: staff.ChucVu, // "ADMIN" hoặc "STAFF"
                userType: "NHANVIEN",
                trangThai: staff.TrangThai,
                hoTen: staff.HoTenNV,
            };
            return next();
        }

        return next(new ApiError(401, "Thông tin xác thực không hợp lệ"));
    } catch (error) {
        return next(error);
    }
}

/**
 * Phân quyền theo vai trò (USER, STAFF, ADMIN)
 */
function authorizeRoles(...allowedRoles) {
    return (req, res, next) => {
        if (!req.user || !allowedRoles.includes(req.user.role)) {
            return next(new ApiError(403, "Bạn không có quyền thực hiện thao tác này"));
        }
        return next();
    };
}

module.exports = {
    verifyToken,
    authorizeRoles,
    requireReader: authorizeRoles("USER"),
    requireStaff: authorizeRoles("STAFF", "ADMIN"),
    requireAdmin: authorizeRoles("ADMIN"),
};
