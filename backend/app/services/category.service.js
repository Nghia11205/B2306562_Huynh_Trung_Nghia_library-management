const { ObjectId } = require("mongodb");
const ApiError = require("../utils/api-error");
const MongoDB = require("../utils/mongodb.util");
const { generateNextCode } = require("../utils/code-generator");

function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildLookupQuery(idOrCode) {
    const clean = String(idOrCode || "").trim();
    if (ObjectId.isValid(clean)) {
        return { $or: [{ _id: new ObjectId(clean) }, { MaTheLoai: clean }] };
    }
    return { MaTheLoai: clean };
}

class CategoryService {
    async findAll(query = {}) {
        const db = MongoDB.getDb();
        const filter = {};
        const search = String(query.search || "").trim();

        if (search) {
            const regex = new RegExp(escapeRegex(search), "i");
            filter.$or = [{ MaTheLoai: regex }, { TenTheLoai: regex }, { MoTa: regex }];
        }

        const [categories, bookCounts] = await Promise.all([
            db.collection("theloai").find(filter).sort({ MaTheLoai: 1 }).toArray(),
            db
                .collection("sach")
                .aggregate([
                    { $match: { DaXoa: { $ne: true } } },
                    { $group: { _id: "$MaTheLoai", count: { $sum: 1 } } },
                ])
                .toArray(),
        ]);

        const countMap = new Map(bookCounts.map((item) => [item._id, item.count]));
        return categories.map((cat) => ({
            ...cat,
            _id: cat._id.toString(),
            SoDauSach: countMap.get(cat.MaTheLoai) || 0,
        }));
    }

    async findByIdOrCode(id) {
        const db = MongoDB.getDb();
        const category = await db.collection("theloai").findOne(buildLookupQuery(id));
        if (!category) {
            throw new ApiError(404, "Không tìm thấy thể loại");
        }
        const soDauSach = await db.collection("sach").countDocuments({
            MaTheLoai: category.MaTheLoai,
            DaXoa: { $ne: true },
        });
        return {
            ...category,
            _id: category._id.toString(),
            SoDauSach: soDauSach,
        };
    }

    async create(payload) {
        const TenTheLoai = String(payload.TenTheLoai || "").trim();
        const MoTa = String(payload.MoTa || "").trim();

        if (!TenTheLoai) {
            throw new ApiError(400, "Vui lòng nhập tên thể loại");
        }

        const db = MongoDB.getDb();
        const col = db.collection("theloai");

        const duplicate = await col.findOne({
            TenTheLoai: new RegExp(`^${escapeRegex(TenTheLoai)}$`, "i"),
        });
        if (duplicate) {
            throw new ApiError(409, "Tên thể loại đã tồn tại");
        }

        const MaTheLoai = await generateNextCode(col, "MaTheLoai", "TL", 3);
        const newCategory = {
            MaTheLoai,
            TenTheLoai,
            MoTa,
        };

        const result = await col.insertOne(newCategory);
        return {
            ...newCategory,
            _id: result.insertedId.toString(),
            SoDauSach: 0,
        };
    }

    async update(id, payload) {
        const db = MongoDB.getDb();
        const col = db.collection("theloai");
        const existing = await col.findOne(buildLookupQuery(id));
        if (!existing) {
            throw new ApiError(404, "Không tìm thấy thể loại");
        }

        const updateFields = {};
        if (payload.TenTheLoai !== undefined) {
            const TenTheLoai = String(payload.TenTheLoai).trim();
            if (!TenTheLoai) {
                throw new ApiError(400, "Tên thể loại không được để trống");
            }
            const duplicate = await col.findOne({
                TenTheLoai: new RegExp(`^${escapeRegex(TenTheLoai)}$`, "i"),
                _id: { $ne: existing._id },
            });
            if (duplicate) {
                throw new ApiError(409, "Tên thể loại đã tồn tại");
            }
            updateFields.TenTheLoai = TenTheLoai;
        }
        if (payload.MoTa !== undefined) {
            updateFields.MoTa = String(payload.MoTa).trim();
        }

        if (Object.keys(updateFields).length === 0) {
            throw new ApiError(400, "Không có dữ liệu cần cập nhật");
        }

        const updated = await col.findOneAndUpdate(
            { _id: existing._id },
            { $set: updateFields },
            { returnDocument: "after" }
        );
        const soDauSach = await db.collection("sach").countDocuments({
            MaTheLoai: updated.MaTheLoai,
            DaXoa: { $ne: true },
        });
        return {
            ...updated,
            _id: updated._id.toString(),
            SoDauSach: soDauSach,
        };
    }

    async remove(id) {
        const db = MongoDB.getDb();
        const col = db.collection("theloai");
        const existing = await col.findOne(buildLookupQuery(id));
        if (!existing) {
            throw new ApiError(404, "Không tìm thấy thể loại");
        }

        // Bảo toàn tham chiếu: không cho xóa thể loại khi vẫn còn đầu sách tham chiếu
        const bookCount = await db.collection("sach").countDocuments({ MaTheLoai: existing.MaTheLoai });
        if (bookCount > 0) {
            throw new ApiError(400, "Không thể xóa thể loại đang có đầu sách tham chiếu");
        }

        await col.deleteOne({ _id: existing._id });
        return { message: "Xóa thể loại thành công" };
    }
}

module.exports = new CategoryService();
