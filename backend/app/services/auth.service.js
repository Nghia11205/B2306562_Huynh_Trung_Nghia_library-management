const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const config = require("../config");
const ApiError = require("../utils/api-error");
const MongoDB = require("../utils/mongodb.util");
const { generateNextCode } = require("../utils/code-generator");

const VALID_GENDERS = ["Nam", "Nữ", "Khác"];
const PHONE_REGEX = /^\d{9,11}$/;

// Chuẩn hóa thông tin độc giả trả về client (luôn ẩn mật khẩu băm)
function formatReader(doc) {
    if (!doc) return null;
    const { MatKhau, ...rest } = doc;
    return {
        ...rest,
        _id: doc._id.toString(),
        code: doc.MaDocGia,
        role: "USER",
        userType: "DOCGIA",
        hoTen: `${doc.HoLot || ""} ${doc.Ten || ""}`.trim(),
    };
}

// Chuẩn hóa thông tin nhân viên/quản trị viên trả về client (luôn ẩn mật khẩu băm)
function formatStaff(doc) {
    if (!doc) return null;
    const { Password, ...rest } = doc;
    return {
        ...rest,
        _id: doc._id.toString(),
        code: doc.MSNV,
        role: doc.ChucVu,
        userType: "NHANVIEN",
        hoTen: doc.HoTenNV,
    };
}

function signToken(payload) {
    return jwt.sign(payload, config.jwt.secret, {
        expiresIn: config.jwt.expiresIn,
    });
}

function parseOptionalDate(value) {
    if (value === undefined || value === null || value === "") {
        return null;
    }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        throw new ApiError(400, "Ngày sinh không hợp lệ");
    }
    return parsed;
}

class AuthService {
    async registerReader(payload) {
        const HoLot = String(payload.HoLot || "").trim();
        const Ten = String(payload.Ten || "").trim();
        const DienThoai = String(payload.DienThoai || "").trim();
        const MatKhau = String(payload.MatKhau || "");
        const DiaChi = String(payload.DiaChi || "").trim();
        const Email = String(payload.Email || "").trim();
        const Phai = payload.Phai ? String(payload.Phai).trim() : "Khác";

        if (!HoLot || !Ten || !DienThoai || !MatKhau) {
            throw new ApiError(400, "Vui lòng nhập đầy đủ họ lót, tên, số điện thoại và mật khẩu");
        }
        if (!PHONE_REGEX.test(DienThoai)) {
            throw new ApiError(400, "Số điện thoại phải gồm từ 9 đến 11 chữ số");
        }
        if (MatKhau.length < 6) {
            throw new ApiError(400, "Mật khẩu phải có ít nhất 6 ký tự");
        }
        if (!VALID_GENDERS.includes(Phai)) {
            throw new ApiError(400, "Giới tính không hợp lệ (chỉ chấp nhận Nam, Nữ hoặc Khác)");
        }

        const NgaySinh = parseOptionalDate(payload.NgaySinh);
        const db = MongoDB.getDb();
        const docGiaCol = db.collection("docgia");

        const existing = await docGiaCol.findOne({ DienThoai });
        if (existing) {
            throw new ApiError(409, "Số điện thoại đã được đăng ký");
        }

        const MaDocGia = await generateNextCode(docGiaCol, "MaDocGia", "DG", 5);
        const hashedPassword = await bcrypt.hash(MatKhau, 10);

        const newReader = {
            MaDocGia,
            HoLot,
            Ten,
            NgaySinh,
            Phai,
            DiaChi,
            DienThoai,
            Email,
            MatKhau: hashedPassword,
            TrangThai: "HoatDong",
            SoLanViPham: 0,
            AnhDaiDien: "",
            CreatedAt: new Date(),
        };

        const result = await docGiaCol.insertOne(newReader);
        const createdReader = { ...newReader, _id: result.insertedId };

        const token = signToken({
            id: createdReader._id.toString(),
            code: createdReader.MaDocGia,
            role: "USER",
            userType: "DOCGIA",
        });

        return {
            token,
            user: formatReader(createdReader),
        };
    }

    async loginReader(payload) {
        const DienThoai = String(payload.DienThoai || "").trim();
        const MatKhau = String(payload.MatKhau || "");

        if (!DienThoai || !MatKhau) {
            throw new ApiError(400, "Vui lòng nhập số điện thoại và mật khẩu");
        }

        const db = MongoDB.getDb();
        const reader = await db.collection("docgia").findOne({ DienThoai });
        if (!reader) {
            throw new ApiError(401, "Số điện thoại hoặc mật khẩu không chính xác");
        }

        const isValidPassword = await bcrypt.compare(MatKhau, reader.MatKhau || "");
        if (!isValidPassword) {
            throw new ApiError(401, "Số điện thoại hoặc mật khẩu không chính xác");
        }

        if (reader.TrangThai === "BiKhoa") {
            throw new ApiError(403, "Tài khoản của bạn đã bị khóa. Vui lòng liên hệ thư viện.");
        }

        const token = signToken({
            id: reader._id.toString(),
            code: reader.MaDocGia,
            role: "USER",
            userType: "DOCGIA",
        });

        return {
            token,
            user: formatReader(reader),
        };
    }

    async loginStaff(payload) {
        const SoDienThoai = String(payload.SoDienThoai || "").trim();
        const Password = String(payload.Password || "");

        if (!SoDienThoai || !Password) {
            throw new ApiError(400, "Vui lòng nhập số điện thoại và mật khẩu");
        }

        const db = MongoDB.getDb();
        const staff = await db.collection("nhanvien").findOne({ SoDienThoai });
        if (!staff) {
            throw new ApiError(401, "Số điện thoại hoặc mật khẩu không chính xác");
        }

        const isValidPassword = await bcrypt.compare(Password, staff.Password || "");
        if (!isValidPassword) {
            throw new ApiError(401, "Số điện thoại hoặc mật khẩu không chính xác");
        }

        if (staff.TrangThai === "BiKhoa") {
            throw new ApiError(403, "Tài khoản nhân viên đã bị khóa");
        }

        const token = signToken({
            id: staff._id.toString(),
            code: staff.MSNV,
            role: staff.ChucVu,
            userType: "NHANVIEN",
        });

        return {
            token,
            user: formatStaff(staff),
        };
    }

    async getCurrentUser(reqUser) {
        const db = MongoDB.getDb();

        if (reqUser.userType === "DOCGIA") {
            const reader = await db.collection("docgia").findOne({ MaDocGia: reqUser.code });
            if (!reader) {
                throw new ApiError(404, "Không tìm thấy thông tin độc giả");
            }
            return formatReader(reader);
        }

        const staff = await db.collection("nhanvien").findOne({ MSNV: reqUser.code });
        if (!staff) {
            throw new ApiError(404, "Không tìm thấy thông tin nhân viên");
        }
        return formatStaff(staff);
    }

    async updateProfile(reqUser, payload) {
        const db = MongoDB.getDb();

        if (reqUser.userType === "DOCGIA") {
            const docGiaCol = db.collection("docgia");
            const updateFields = {};

            if (payload.HoLot !== undefined) {
                const HoLot = String(payload.HoLot).trim();
                if (!HoLot) throw new ApiError(400, "Họ lót không được để trống");
                updateFields.HoLot = HoLot;
            }
            if (payload.Ten !== undefined) {
                const Ten = String(payload.Ten).trim();
                if (!Ten) throw new ApiError(400, "Tên không được để trống");
                updateFields.Ten = Ten;
            }
            if (payload.DiaChi !== undefined) {
                updateFields.DiaChi = String(payload.DiaChi).trim();
            }
            if (payload.Email !== undefined) {
                updateFields.Email = String(payload.Email).trim();
            }
            if (payload.Phai !== undefined) {
                const Phai = String(payload.Phai).trim();
                if (!VALID_GENDERS.includes(Phai)) {
                    throw new ApiError(400, "Giới tính không hợp lệ");
                }
                updateFields.Phai = Phai;
            }
            if (payload.NgaySinh !== undefined) {
                updateFields.NgaySinh = parseOptionalDate(payload.NgaySinh);
            }
            if (payload.DienThoai !== undefined) {
                const DienThoai = String(payload.DienThoai).trim();
                if (!PHONE_REGEX.test(DienThoai)) {
                    throw new ApiError(400, "Số điện thoại phải gồm từ 9 đến 11 chữ số");
                }
                const duplicate = await docGiaCol.findOne({
                    DienThoai,
                    MaDocGia: { $ne: reqUser.code },
                });
                if (duplicate) {
                    throw new ApiError(409, "Số điện thoại đã được sử dụng bởi độc giả khác");
                }
                updateFields.DienThoai = DienThoai;
            }

            if (Object.keys(updateFields).length === 0) {
                throw new ApiError(400, "Không có thông tin nào cần cập nhật");
            }

            const updated = await docGiaCol.findOneAndUpdate(
                { MaDocGia: reqUser.code },
                { $set: updateFields },
                { returnDocument: "after" }
            );
            if (!updated) {
                throw new ApiError(404, "Không tìm thấy hồ sơ độc giả");
            }
            return formatReader(updated);
        }

        const nhanVienCol = db.collection("nhanvien");
        const updateFields = {};

        if (payload.HoTenNV !== undefined) {
            const HoTenNV = String(payload.HoTenNV).trim();
            if (!HoTenNV) throw new ApiError(400, "Họ tên nhân viên không được để trống");
            updateFields.HoTenNV = HoTenNV;
        }
        if (payload.DiaChi !== undefined) {
            updateFields.DiaChi = String(payload.DiaChi).trim();
        }
        if (payload.SoDienThoai !== undefined) {
            const SoDienThoai = String(payload.SoDienThoai).trim();
            if (!PHONE_REGEX.test(SoDienThoai)) {
                throw new ApiError(400, "Số điện thoại phải gồm từ 9 đến 11 chữ số");
            }
            const duplicate = await nhanVienCol.findOne({
                SoDienThoai,
                MSNV: { $ne: reqUser.code },
            });
            if (duplicate) {
                throw new ApiError(409, "Số điện thoại đã được sử dụng bởi nhân viên khác");
            }
            updateFields.SoDienThoai = SoDienThoai;
        }

        if (Object.keys(updateFields).length === 0) {
            throw new ApiError(400, "Không có thông tin nào cần cập nhật");
        }

        const updated = await nhanVienCol.findOneAndUpdate(
            { MSNV: reqUser.code },
            { $set: updateFields },
            { returnDocument: "after" }
        );
        if (!updated) {
            throw new ApiError(404, "Không tìm thấy hồ sơ nhân viên");
        }
        return formatStaff(updated);
    }

    async changePassword(reqUser, payload) {
        const matKhauCu = String(payload.matKhauCu || "");
        const matKhauMoi = String(payload.matKhauMoi || "");

        if (!matKhauCu || !matKhauMoi) {
            throw new ApiError(400, "Vui lòng nhập mật khẩu hiện tại và mật khẩu mới");
        }
        if (matKhauMoi.length < 6) {
            throw new ApiError(400, "Mật khẩu mới phải có ít nhất 6 ký tự");
        }

        const db = MongoDB.getDb();
        const isReader = reqUser.userType === "DOCGIA";
        const collection = db.collection(isReader ? "docgia" : "nhanvien");
        const filter = isReader ? { MaDocGia: reqUser.code } : { MSNV: reqUser.code };
        const passwordField = isReader ? "MatKhau" : "Password";

        const account = await collection.findOne(filter);
        if (!account) {
            throw new ApiError(404, "Không tìm thấy tài khoản");
        }

        const isMatch = await bcrypt.compare(matKhauCu, account[passwordField] || "");
        if (!isMatch) {
            throw new ApiError(400, "Mật khẩu hiện tại không chính xác");
        }

        const hashedPassword = await bcrypt.hash(matKhauMoi, 10);
        await collection.updateOne(filter, { $set: { [passwordField]: hashedPassword } });

        return { message: "Đổi mật khẩu thành công" };
    }
}

module.exports = new AuthService();
