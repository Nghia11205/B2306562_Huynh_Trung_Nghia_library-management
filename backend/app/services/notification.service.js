const { ObjectId } = require("mongodb");
const ApiError = require("../utils/api-error");
const MongoDB = require("../utils/mongodb.util");

class NotificationService {
    async getMyNotifications(reqUser, query = {}) {
        const db = MongoDB.getDb();
        const col = db.collection("thongbao");

        const baseFilter = {
            MaNguoiNhan: reqUser.code,
            LoaiNguoiNhan: reqUser.userType,
        };

        const listFilter = { ...baseFilter };
        if (query.unreadOnly === "true") {
            listFilter.DaDoc = false;
        }

        const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 30));

        const [items, unreadCount] = await Promise.all([
            col.find(listFilter).sort({ ThoiGian: -1, _id: -1 }).limit(limit).toArray(),
            col.countDocuments({ ...baseFilter, DaDoc: false }),
        ]);

        return {
            notifications: items.map((item) => ({
                ...item,
                _id: item._id.toString(),
            })),
            unreadCount,
        };
    }

    async markAsRead(reqUser, notificationId) {
        const cleanId = String(notificationId || "").trim();
        if (!ObjectId.isValid(cleanId)) {
            throw new ApiError(400, "Mã thông báo không hợp lệ");
        }

        const db = MongoDB.getDb();
        const col = db.collection("thongbao");

        // Chỉ cho phép đánh dấu thông báo thuộc chính người dùng đang đăng nhập
        const updated = await col.findOneAndUpdate(
            {
                _id: new ObjectId(cleanId),
                MaNguoiNhan: reqUser.code,
                LoaiNguoiNhan: reqUser.userType,
            },
            { $set: { DaDoc: true } },
            { returnDocument: "after" }
        );

        if (!updated) {
            throw new ApiError(404, "Không tìm thấy thông báo");
        }

        const unreadCount = await col.countDocuments({
            MaNguoiNhan: reqUser.code,
            LoaiNguoiNhan: reqUser.userType,
            DaDoc: false,
        });

        return {
            notification: {
                ...updated,
                _id: updated._id.toString(),
            },
            unreadCount,
        };
    }

    async markAllAsRead(reqUser) {
        const db = MongoDB.getDb();
        const col = db.collection("thongbao");

        const result = await col.updateMany(
            {
                MaNguoiNhan: reqUser.code,
                LoaiNguoiNhan: reqUser.userType,
                DaDoc: false,
            },
            { $set: { DaDoc: true } }
        );

        return {
            message: "Đã đánh dấu tất cả thông báo là đã đọc",
            modifiedCount: result.modifiedCount,
            unreadCount: 0,
        };
    }

    // Helper nội bộ: tạo thông báo gửi đến một độc giả hoặc nhân viên cụ thể
    async create({ MaNguoiNhan, LoaiNguoiNhan, TieuDe, NoiDung, LienKet = "" }) {
        const db = MongoDB.getDb();
        const doc = {
            MaNguoiNhan,
            LoaiNguoiNhan,
            TieuDe,
            NoiDung,
            LienKet: String(LienKet || "").trim(),
            DaDoc: false,
            ThoiGian: new Date(),
        };
        const result = await db.collection("thongbao").insertOne(doc);
        return { ...doc, _id: result.insertedId.toString() };
    }

    // Helper nội bộ: gửi thông báo cho toàn bộ thủ thư / quản trị viên đang hoạt động
    async notifyActiveStaff({ TieuDe, NoiDung, LienKet = "" }) {
        const db = MongoDB.getDb();
        const staffs = await db
            .collection("nhanvien")
            .find({ TrangThai: "HoatDong" }, { projection: { MSNV: 1 } })
            .toArray();

        if (!staffs.length) return;

        const now = new Date();
        const cleanLink = String(LienKet || "").trim();
        const docs = staffs.map((staff) => ({
            MaNguoiNhan: staff.MSNV,
            LoaiNguoiNhan: "NHANVIEN",
            TieuDe,
            NoiDung,
            LienKet: cleanLink,
            DaDoc: false,
            ThoiGian: now,
        }));

        await db.collection("thongbao").insertMany(docs);
    }
}

module.exports = new NotificationService();
