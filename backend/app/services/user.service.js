const bcrypt = require("bcryptjs");
const { ObjectId } = require("mongodb");
const ApiError = require("../utils/api-error");
const MongoDB = require("../utils/mongodb.util");
const { generateNextCode } = require("../utils/code-generator");
const notificationService = require("./notification.service");

const PHONE_REGEX = /^\d{9,11}$/;
const VALID_READER_STATUSES = ["HoatDong", "BiKhoa", "DanhSachDen"];
const VALID_STAFF_STATUSES = ["HoatDong", "BiKhoa"];
const VALID_STAFF_ROLES = ["STAFF", "ADMIN"];

function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildLookupQuery(idOrCode, codeField) {
    const clean = String(idOrCode || "").trim();
    if (ObjectId.isValid(clean)) {
        return { $or: [{ _id: new ObjectId(clean) }, { [codeField]: clean }] };
    }
    return { [codeField]: clean };
}

class UserService {
    async getReaders(query = {}) {
        const db = MongoDB.getDb();
        const docGiaCol = db.collection("docgia");
        const filter = {};

        const trangThai = String(query.trangThai || "").trim();
        if (trangThai) {
            filter.TrangThai = trangThai;
        }

        const search = String(query.search || "").trim();
        if (search) {
            const regex = new RegExp(escapeRegex(search), "i");
            filter.$or = [
                { MaDocGia: regex },
                { HoLot: regex },
                { Ten: regex },
                { DienThoai: regex },
                { Email: regex },
            ];
        }

        const [readers, activeBorrowStats, statusStats] = await Promise.all([
            docGiaCol.find(filter, { projection: { MatKhau: 0 } }).sort({ MaDocGia: 1 }).toArray(),
            db
                .collection("theodoimuonsach")
                .aggregate([
                    { $match: { TrangThai: { $in: ["ChoDuyet", "ChoNhan", "DangMuon"] } } },
                    { $group: { _id: "$MaDocGia", count: { $sum: 1 } } },
                ])
                .toArray(),
            docGiaCol.aggregate([{ $group: { _id: "$TrangThai", count: { $sum: 1 } } }]).toArray(),
        ]);

        const borrowCountMap = new Map(activeBorrowStats.map((item) => [item._id, item.count]));
        const counts = { TatCa: 0, HoatDong: 0, BiKhoa: 0, DanhSachDen: 0 };
        for (const stat of statusStats) {
            if (counts[stat._id] !== undefined) {
                counts[stat._id] = stat.count;
            }
            counts.TatCa += stat.count;
        }

        return {
            readers: readers.map((r) => ({
                ...r,
                _id: r._id.toString(),
                HoTen: `${r.HoLot || ""} ${r.Ten || ""}`.trim(),
                SoPhieuDangLuuThong: borrowCountMap.get(r.MaDocGia) || 0,
            })),
            counts,
        };
    }

    async updateReaderStatus(idOrCode, payload = {}) {
        const trangThai = String(payload.TrangThai || "").trim();
        const lyDo = String(payload.lyDo || payload.GhiChu || "").trim();

        if (!VALID_READER_STATUSES.includes(trangThai)) {
            throw new ApiError(400, "Trạng thái độc giả không hợp lệ");
        }

        const db = MongoDB.getDb();
        const docGiaCol = db.collection("docgia");
        const existing = await docGiaCol.findOne(buildLookupQuery(idOrCode, "MaDocGia"));
        if (!existing) {
            throw new ApiError(404, "Không tìm thấy hồ sơ độc giả");
        }

        const updateFields = { TrangThai: trangThai };
        // Khi Admin gỡ từ danh sách đen về HoatDong thì đặt lại số lần vi phạm về 0
        if (existing.TrangThai === "DanhSachDen" && trangThai === "HoatDong") {
            updateFields.SoLanViPham = 0;
        }

        const updated = await docGiaCol.findOneAndUpdate(
            { _id: existing._id },
            { $set: updateFields },
            { returnDocument: "after", projection: { MatKhau: 0 } }
        );

        const reasonText = lyDo ? ` Lý do: ${lyDo}.` : "";
        let tieuDe = "Cập nhật trạng thái thẻ thư viện";
        let noiDung = `Trạng thái thẻ thư viện của bạn đã được cập nhật sang "${trangThai}".${reasonText}`;

        if (trangThai === "BiKhoa") {
            tieuDe = "Thẻ thư viện đã bị khóa";
            noiDung = `Tài khoản độc giả ${existing.MaDocGia} đã bị quản trị viên khóa.${reasonText}`;
        } else if (existing.TrangThai === "DanhSachDen" && trangThai === "HoatDong") {
            tieuDe = "Đã gỡ khỏi danh sách đen";
            noiDung = `Thẻ thư viện ${existing.MaDocGia} đã được khôi phục hoạt động và đặt lại số lần vi phạm về 0.${reasonText}`;
        } else if (trangThai === "HoatDong") {
            tieuDe = "Thẻ thư viện đã được mở khóa";
            noiDung = `Tài khoản độc giả ${existing.MaDocGia} đã hoạt động trở lại.${reasonText}`;
        }

        await notificationService.create({
            MaNguoiNhan: existing.MaDocGia,
            LoaiNguoiNhan: "DOCGIA",
            TieuDe: tieuDe,
            NoiDung: noiDung,
            LienKet: "/profile",
        });

        return {
            ...updated,
            _id: updated._id.toString(),
            HoTen: `${updated.HoLot || ""} ${updated.Ten || ""}`.trim(),
        };
    }

    async unblacklistReader(idOrCode, payload = {}) {
        const db = MongoDB.getDb();
        const existing = await db
            .collection("docgia")
            .findOne(buildLookupQuery(idOrCode, "MaDocGia"));

        if (!existing) {
            throw new ApiError(404, "Không tìm thấy hồ sơ độc giả");
        }
        if (existing.TrangThai !== "DanhSachDen") {
            throw new ApiError(400, "Độc giả này hiện không nằm trong danh sách đen");
        }

        return this.updateReaderStatus(idOrCode, {
            TrangThai: "HoatDong",
            lyDo: payload.lyDo || payload.GhiChu || "Quản trị viên xét duyệt gỡ khỏi danh sách đen",
        });
    }

    async getStaffs(query = {}) {
        const db = MongoDB.getDb();
        const filter = {};

        const chucVu = String(query.chucVu || "").trim();
        if (chucVu) {
            filter.ChucVu = chucVu;
        }

        const trangThai = String(query.trangThai || "").trim();
        if (trangThai) {
            filter.TrangThai = trangThai;
        }

        const search = String(query.search || "").trim();
        if (search) {
            const regex = new RegExp(escapeRegex(search), "i");
            filter.$or = [{ MSNV: regex }, { HoTenNV: regex }, { SoDienThoai: regex }];
        }

        const staffs = await db
            .collection("nhanvien")
            .find(filter, { projection: { Password: 0 } })
            .sort({ MSNV: 1 })
            .toArray();

        return staffs.map((s) => ({
            ...s,
            _id: s._id.toString(),
        }));
    }

    async createStaff(payload = {}) {
        const HoTenNV = String(payload.HoTenNV || "").trim();
        const SoDienThoai = String(payload.SoDienThoai || "").trim();
        const Password = String(payload.Password || "");
        const DiaChi = String(payload.DiaChi || "").trim();
        const ChucVu = payload.ChucVu ? String(payload.ChucVu).trim().toUpperCase() : "STAFF";

        if (!HoTenNV || !SoDienThoai || !Password) {
            throw new ApiError(400, "Vui lòng nhập đầy đủ họ tên, số điện thoại và mật khẩu");
        }
        if (!PHONE_REGEX.test(SoDienThoai)) {
            throw new ApiError(400, "Số điện thoại phải gồm từ 9 đến 11 chữ số");
        }
        if (Password.length < 6) {
            throw new ApiError(400, "Mật khẩu nhân viên phải có ít nhất 6 ký tự");
        }
        if (!VALID_STAFF_ROLES.includes(ChucVu)) {
            throw new ApiError(400, "Chức vụ chỉ chấp nhận STAFF hoặc ADMIN");
        }

        const db = MongoDB.getDb();
        const col = db.collection("nhanvien");

        const duplicate = await col.findOne({ SoDienThoai });
        if (duplicate) {
            throw new ApiError(409, "Số điện thoại đã được sử dụng cho tài khoản nhân viên khác");
        }

        const MSNV = await generateNextCode(col, "MSNV", "NV", 4);
        const hashedPassword = await bcrypt.hash(Password, 10);

        const newStaff = {
            MSNV,
            HoTenNV,
            Password: hashedPassword,
            ChucVu,
            DiaChi,
            SoDienThoai,
            TrangThai: "HoatDong",
            CreatedAt: new Date(),
        };

        const result = await col.insertOne(newStaff);
        const { Password: _, ...safeStaff } = newStaff;
        return {
            ...safeStaff,
            _id: result.insertedId.toString(),
        };
    }

    async updateStaffStatus(reqUser, idOrCode, payload = {}) {
        const trangThai = String(payload.TrangThai || "").trim();
        if (!VALID_STAFF_STATUSES.includes(trangThai)) {
            throw new ApiError(400, "Trạng thái nhân viên không hợp lệ (HoatDong hoặc BiKhoa)");
        }

        const db = MongoDB.getDb();
        const col = db.collection("nhanvien");
        const existing = await col.findOne(buildLookupQuery(idOrCode, "MSNV"));
        if (!existing) {
            throw new ApiError(404, "Không tìm thấy tài khoản nhân viên");
        }

        // Bảo vệ quản trị tối cao: không tự khóa chính mình và không khóa tài khoản ADMIN
        if (existing.MSNV === reqUser.code && trangThai === "BiKhoa") {
            throw new ApiError(400, "Không thể tự khóa tài khoản của chính mình");
        }
        if (existing.ChucVu === "ADMIN" && trangThai === "BiKhoa") {
            throw new ApiError(400, "Không thể khóa tài khoản Quản trị viên (ADMIN)");
        }

        const updated = await col.findOneAndUpdate(
            { _id: existing._id },
            { $set: { TrangThai: trangThai } },
            { returnDocument: "after", projection: { Password: 0 } }
        );

        await notificationService.create({
            MaNguoiNhan: existing.MSNV,
            LoaiNguoiNhan: "NHANVIEN",
            TieuDe: trangThai === "BiKhoa" ? "Tài khoản nhân viên bị khóa" : "Tài khoản nhân viên đã mở khóa",
            NoiDung:
                trangThai === "BiKhoa"
                    ? `Tài khoản ${existing.MSNV} đã bị quản trị viên tạm khóa.`
                    : `Tài khoản ${existing.MSNV} đã được mở khóa và có thể đăng nhập trở lại.`,
            LienKet: "/admin",
        });

        return {
            ...updated,
            _id: updated._id.toString(),
        };
    }
}

module.exports = new UserService();
