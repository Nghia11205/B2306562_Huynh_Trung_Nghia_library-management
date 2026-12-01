const { ObjectId } = require("mongodb");
const ApiError = require("../utils/api-error");
const MongoDB = require("../utils/mongodb.util");
const { generateNextCode } = require("../utils/code-generator");
const { removeLocalFile } = require("../middlewares/upload.middleware");

function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildActiveBookLookup(idOrCode) {
    const clean = String(idOrCode || "").trim();
    const idCondition = ObjectId.isValid(clean)
        ? { $or: [{ _id: new ObjectId(clean) }, { MaSach: clean }] }
        : { MaSach: clean };
    return { ...idCondition, DaXoa: { $ne: true } };
}

function parseNonNegativeNumber(value, fieldLabel, isInteger = false) {
    const num = Number(value);
    if (!Number.isFinite(num) || num < 0) {
        throw new ApiError(400, `${fieldLabel} phải là số không âm hợp lệ`);
    }
    if (isInteger && !Number.isInteger(num)) {
        throw new ApiError(400, `${fieldLabel} phải là số nguyên`);
    }
    return num;
}

function parsePublishYear(value) {
    const year = Number(value);
    if (!Number.isInteger(year) || year < 1000 || year > 2100) {
        throw new ApiError(400, "Năm xuất bản không hợp lệ (1000 - 2100)");
    }
    return year;
}

function buildSortOption(sortKey) {
    switch (sortKey) {
        case "popular":
            return { LuotMuon: -1, CreatedAt: -1 };
        case "price_asc":
            return { DonGia: 1, MaSach: 1 };
        case "price_desc":
            return { DonGia: -1, MaSach: 1 };
        case "name_asc":
            return { TenSach: 1 };
        case "newest":
        default:
            return { CreatedAt: -1, MaSach: -1 };
    }
}

class BookService {
    // Bổ sung TenNXB, TenTheLoai, điểm trung bình và số lượt đánh giá cho danh sách sách
    async enrichBooks(books) {
        if (!books.length) return [];

        const db = MongoDB.getDb();
        const maNXBs = [...new Set(books.map((b) => b.MaNXB).filter(Boolean))];
        const maTheLoais = [...new Set(books.map((b) => b.MaTheLoai).filter(Boolean))];
        const maSachs = books.map((b) => b.MaSach);

        const [publishers, categories, reviewStats] = await Promise.all([
            db.collection("nhaxuatban").find({ MaNXB: { $in: maNXBs } }).toArray(),
            db.collection("theloai").find({ MaTheLoai: { $in: maTheLoais } }).toArray(),
            db
                .collection("danhgia")
                .aggregate([
                    { $match: { MaSach: { $in: maSachs } } },
                    {
                        $group: {
                            _id: "$MaSach",
                            DiemTrungBinh: { $avg: "$SoSao" },
                            SoLuotDanhGia: { $sum: 1 },
                        },
                    },
                ])
                .toArray(),
        ]);

        const pubMap = new Map(publishers.map((p) => [p.MaNXB, p]));
        const catMap = new Map(categories.map((c) => [c.MaTheLoai, c]));
        const reviewMap = new Map(reviewStats.map((r) => [r._id, r]));

        return books.map((book) => {
            const pub = pubMap.get(book.MaNXB);
            const cat = catMap.get(book.MaTheLoai);
            const review = reviewMap.get(book.MaSach);

            return {
                ...book,
                _id: book._id.toString(),
                TenNXB: pub ? pub.TenNXB : "",
                DiaChiNXB: pub ? pub.DiaChi : "",
                TenTheLoai: cat ? cat.TenTheLoai : "",
                DiemTrungBinh: review ? Number(review.DiemTrungBinh.toFixed(1)) : 0,
                SoLuotDanhGia: review ? review.SoLuotDanhGia : 0,
            };
        });
    }

    async findAll(query = {}) {
        const db = MongoDB.getDb();
        const filter = { DaXoa: { $ne: true } };

        const search = String(query.search || "").trim();
        if (search) {
            const regex = new RegExp(escapeRegex(search), "i");
            filter.$or = [{ TenSach: regex }, { TacGia: regex }, { MaSach: regex }];
        }

        const maNXB = String(query.maNXB || query.MaNXB || "").trim();
        if (maNXB) {
            filter.MaNXB = maNXB;
        }

        const maTheLoai = String(query.maTheLoai || query.MaTheLoai || "").trim();
        if (maTheLoai) {
            filter.MaTheLoai = maTheLoai;
        }

        if (query.inStock === "true") {
            filter.SoQuyen = { $gt: 0 };
        } else if (query.inStock === "false") {
            filter.SoQuyen = { $lte: 0 };
        }

        const minPrice = query.minPrice !== undefined && query.minPrice !== "" ? Number(query.minPrice) : null;
        const maxPrice = query.maxPrice !== undefined && query.maxPrice !== "" ? Number(query.maxPrice) : null;
        if (Number.isFinite(minPrice) || Number.isFinite(maxPrice)) {
            filter.DonGia = {};
            if (Number.isFinite(minPrice)) filter.DonGia.$gte = minPrice;
            if (Number.isFinite(maxPrice)) filter.DonGia.$lte = maxPrice;
        }

        const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
        const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 8));
        const skip = (page - 1) * limit;
        const sort = buildSortOption(query.sort);

        const sachCol = db.collection("sach");
        const [rawBooks, total] = await Promise.all([
            sachCol.find(filter).sort(sort).skip(skip).limit(limit).toArray(),
            sachCol.countDocuments(filter),
        ]);

        const books = await this.enrichBooks(rawBooks);
        return {
            books,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(1, Math.ceil(total / limit)),
            },
        };
    }

    async findByIdOrCode(id) {
        const db = MongoDB.getDb();
        const book = await db.collection("sach").findOne(buildActiveBookLookup(id));
        if (!book) {
            throw new ApiError(404, "Không tìm thấy thông tin sách");
        }
        const [enriched] = await this.enrichBooks([book]);
        return enriched;
    }

    async create(payload, file) {
        const uploadedPath = file ? `/uploads/${file.filename}` : "";

        try {
            const TenSach = String(payload.TenSach || "").trim();
            const TacGia = String(payload.TacGia || "").trim();
            const MaNXB = String(payload.MaNXB || "").trim();
            const MaTheLoai = String(payload.MaTheLoai || "").trim();
            const MoTa = String(payload.MoTa || "").trim();

            if (
                !TenSach ||
                !TacGia ||
                !MaNXB ||
                !MaTheLoai ||
                payload.DonGia === undefined ||
                payload.SoQuyen === undefined ||
                payload.NamXuatBan === undefined
            ) {
                throw new ApiError(
                    400,
                    "Vui lòng nhập đầy đủ tên sách, tác giả, nhà xuất bản, thể loại, đơn giá, số quyển và năm xuất bản"
                );
            }

            const DonGia = parseNonNegativeNumber(payload.DonGia, "Đơn giá");
            const SoQuyen = parseNonNegativeNumber(payload.SoQuyen, "Số quyển", true);
            const NamXuatBan = parsePublishYear(payload.NamXuatBan);

            const db = MongoDB.getDb();
            const [publisher, category] = await Promise.all([
                db.collection("nhaxuatban").findOne({ MaNXB }),
                db.collection("theloai").findOne({ MaTheLoai }),
            ]);

            if (!publisher) {
                throw new ApiError(400, "Mã nhà xuất bản không tồn tại");
            }
            if (!category) {
                throw new ApiError(400, "Mã thể loại không tồn tại");
            }

            const sachCol = db.collection("sach");
            const MaSach = await generateNextCode(sachCol, "MaSach", "SACH", 4);
            const HinhAnh = uploadedPath || String(payload.HinhAnh || "").trim();

            const newBook = {
                MaSach,
                TenSach,
                DonGia,
                SoQuyen,
                NamXuatBan,
                MaNXB,
                TacGia,
                MaTheLoai,
                HinhAnh,
                MoTa,
                LuotMuon: 0,
                DaXoa: false,
                CreatedAt: new Date(),
            };

            const result = await sachCol.insertOne(newBook);
            const [enriched] = await this.enrichBooks([{ ...newBook, _id: result.insertedId }]);
            return enriched;
        } catch (error) {
            if (uploadedPath) removeLocalFile(uploadedPath);
            throw error;
        }
    }

    async update(id, payload, file) {
        const uploadedPath = file ? `/uploads/${file.filename}` : "";

        try {
            const db = MongoDB.getDb();
            const sachCol = db.collection("sach");
            const existing = await sachCol.findOne(buildActiveBookLookup(id));
            if (!existing) {
                throw new ApiError(404, "Không tìm thấy thông tin sách");
            }

            const updateFields = {};

            if (payload.TenSach !== undefined) {
                const TenSach = String(payload.TenSach).trim();
                if (!TenSach) throw new ApiError(400, "Tên sách không được để trống");
                updateFields.TenSach = TenSach;
            }
            if (payload.TacGia !== undefined) {
                const TacGia = String(payload.TacGia).trim();
                if (!TacGia) throw new ApiError(400, "Tác giả không được để trống");
                updateFields.TacGia = TacGia;
            }
            if (payload.DonGia !== undefined) {
                updateFields.DonGia = parseNonNegativeNumber(payload.DonGia, "Đơn giá");
            }
            if (payload.SoQuyen !== undefined) {
                updateFields.SoQuyen = parseNonNegativeNumber(payload.SoQuyen, "Số quyển", true);
            }
            if (payload.NamXuatBan !== undefined) {
                updateFields.NamXuatBan = parsePublishYear(payload.NamXuatBan);
            }
            if (payload.MoTa !== undefined) {
                updateFields.MoTa = String(payload.MoTa).trim();
            }
            if (payload.MaNXB !== undefined) {
                const MaNXB = String(payload.MaNXB).trim();
                const publisher = await db.collection("nhaxuatban").findOne({ MaNXB });
                if (!publisher) throw new ApiError(400, "Mã nhà xuất bản không tồn tại");
                updateFields.MaNXB = MaNXB;
            }
            if (payload.MaTheLoai !== undefined) {
                const MaTheLoai = String(payload.MaTheLoai).trim();
                const category = await db.collection("theloai").findOne({ MaTheLoai });
                if (!category) throw new ApiError(400, "Mã thể loại không tồn tại");
                updateFields.MaTheLoai = MaTheLoai;
            }

            if (uploadedPath) {
                updateFields.HinhAnh = uploadedPath;
            } else if (payload.HinhAnh !== undefined) {
                updateFields.HinhAnh = String(payload.HinhAnh).trim();
            }

            if (Object.keys(updateFields).length === 0) {
                throw new ApiError(400, "Không có thông tin nào cần cập nhật");
            }

            const updated = await sachCol.findOneAndUpdate(
                { _id: existing._id },
                { $set: updateFields },
                { returnDocument: "after" }
            );

            // Xóa ảnh bìa cục bộ cũ nếu đã thay ảnh mới hoặc xóa ảnh
            if (updateFields.HinhAnh !== undefined && existing.HinhAnh !== updateFields.HinhAnh) {
                removeLocalFile(existing.HinhAnh);
            }

            const [enriched] = await this.enrichBooks([updated]);
            return enriched;
        } catch (error) {
            if (uploadedPath) removeLocalFile(uploadedPath);
            throw error;
        }
    }

    async softDelete(id) {
        const db = MongoDB.getDb();
        const sachCol = db.collection("sach");
        const existing = await sachCol.findOne(buildActiveBookLookup(id));
        if (!existing) {
            throw new ApiError(404, "Không tìm thấy thông tin sách");
        }

        // Không cho xóa mềm nếu sách vẫn đang có phiếu mượn lưu thông
        const activeBorrowCount = await db.collection("theodoimuonsach").countDocuments({
            MaSach: existing.MaSach,
            TrangThai: { $in: ["ChoDuyet", "ChoNhan", "DangMuon"] },
        });
        if (activeBorrowCount > 0) {
            throw new ApiError(
                400,
                "Không thể xóa sách đang có phiếu mượn chờ duyệt, chờ nhận hoặc đang mượn"
            );
        }

        await sachCol.updateOne({ _id: existing._id }, { $set: { DaXoa: true } });
        return { message: "Xóa đầu sách thành công" };
    }
}

module.exports = new BookService();
