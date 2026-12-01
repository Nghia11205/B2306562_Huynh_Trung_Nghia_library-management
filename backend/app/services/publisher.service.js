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
        return { $or: [{ _id: new ObjectId(clean) }, { MaNXB: clean }] };
    }
    return { MaNXB: clean };
}

class PublisherService {
    async findAll(query = {}) {
        const db = MongoDB.getDb();
        const filter = {};
        const search = String(query.search || "").trim();

        if (search) {
            const regex = new RegExp(escapeRegex(search), "i");
            filter.$or = [{ MaNXB: regex }, { TenNXB: regex }, { DiaChi: regex }];
        }

        const [publishers, bookCounts] = await Promise.all([
            db.collection("nhaxuatban").find(filter).sort({ MaNXB: 1 }).toArray(),
            db
                .collection("sach")
                .aggregate([
                    { $match: { DaXoa: { $ne: true } } },
                    { $group: { _id: "$MaNXB", count: { $sum: 1 } } },
                ])
                .toArray(),
        ]);

        const countMap = new Map(bookCounts.map((item) => [item._id, item.count]));
        return publishers.map((pub) => ({
            ...pub,
            _id: pub._id.toString(),
            SoDauSach: countMap.get(pub.MaNXB) || 0,
        }));
    }

    async findByIdOrCode(id) {
        const db = MongoDB.getDb();
        const publisher = await db.collection("nhaxuatban").findOne(buildLookupQuery(id));
        if (!publisher) {
            throw new ApiError(404, "Không tìm thấy nhà xuất bản");
        }
        const soDauSach = await db.collection("sach").countDocuments({
            MaNXB: publisher.MaNXB,
            DaXoa: { $ne: true },
        });
        return {
            ...publisher,
            _id: publisher._id.toString(),
            SoDauSach: soDauSach,
        };
    }

    async create(payload) {
        const TenNXB = String(payload.TenNXB || "").trim();
        const DiaChi = String(payload.DiaChi || "").trim();

        if (!TenNXB || !DiaChi) {
            throw new ApiError(400, "Vui lòng nhập đầy đủ tên và địa chỉ nhà xuất bản");
        }

        const db = MongoDB.getDb();
        const col = db.collection("nhaxuatban");

        const duplicate = await col.findOne({
            TenNXB: new RegExp(`^${escapeRegex(TenNXB)}$`, "i"),
        });
        if (duplicate) {
            throw new ApiError(409, "Tên nhà xuất bản đã tồn tại");
        }

        const MaNXB = await generateNextCode(col, "MaNXB", "NXB", 4);
        const newPublisher = {
            MaNXB,
            TenNXB,
            DiaChi,
            CreatedAt: new Date(),
        };

        const result = await col.insertOne(newPublisher);
        return {
            ...newPublisher,
            _id: result.insertedId.toString(),
            SoDauSach: 0,
        };
    }

    async update(id, payload) {
        const db = MongoDB.getDb();
        const col = db.collection("nhaxuatban");
        const existing = await col.findOne(buildLookupQuery(id));
        if (!existing) {
            throw new ApiError(404, "Không tìm thấy nhà xuất bản");
        }

        const updateFields = {};
        if (payload.TenNXB !== undefined) {
            const TenNXB = String(payload.TenNXB).trim();
            if (!TenNXB) {
                throw new ApiError(400, "Tên nhà xuất bản không được để trống");
            }
            const duplicate = await col.findOne({
                TenNXB: new RegExp(`^${escapeRegex(TenNXB)}$`, "i"),
                _id: { $ne: existing._id },
            });
            if (duplicate) {
                throw new ApiError(409, "Tên nhà xuất bản đã tồn tại");
            }
            updateFields.TenNXB = TenNXB;
        }
        if (payload.DiaChi !== undefined) {
            const DiaChi = String(payload.DiaChi).trim();
            if (!DiaChi) {
                throw new ApiError(400, "Địa chỉ nhà xuất bản không được để trống");
            }
            updateFields.DiaChi = DiaChi;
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
            MaNXB: updated.MaNXB,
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
        const col = db.collection("nhaxuatban");
        const existing = await col.findOne(buildLookupQuery(id));
        if (!existing) {
            throw new ApiError(404, "Không tìm thấy nhà xuất bản");
        }

        // Bảo toàn tham chiếu: không cho xóa NXB khi vẫn còn đầu sách tham chiếu
        const bookCount = await db.collection("sach").countDocuments({ MaNXB: existing.MaNXB });
        if (bookCount > 0) {
            throw new ApiError(400, "Không thể xóa nhà xuất bản đang có đầu sách tham chiếu");
        }

        await col.deleteOne({ _id: existing._id });
        return { message: "Xóa nhà xuất bản thành công" };
    }
}

module.exports = new PublisherService();
