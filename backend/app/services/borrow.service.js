const { ObjectId } = require("mongodb");
const config = require("../config");
const ApiError = require("../utils/api-error");
const MongoDB = require("../utils/mongodb.util");
const notificationService = require("./notification.service");

const DAY_MS = 24 * 60 * 60 * 1000;
const ACTIVE_STATUSES = ["ChoDuyet", "ChoNhan", "DangMuon"];

function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseObjectId(id, label = "Mã phiếu mượn") {
    const clean = String(id || "").trim();
    if (!ObjectId.isValid(clean)) {
        throw new ApiError(400, `${label} không hợp lệ`);
    }
    return new ObjectId(clean);
}

function formatDateVi(date) {
    if (!date) return "";
    const d = new Date(date);
    const day = String(d.getDate()).padStart(2, "0");
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const year = d.getFullYear();
    return `${day}/${month}/${year}`;
}

function calculateOverdueDays(dueDate, compareDate = new Date()) {
    if (!dueDate) return 0;
    const diffMs = compareDate.getTime() - new Date(dueDate).getTime();
    if (diffMs <= 0) return 0;
    return Math.ceil(diffMs / DAY_MS);
}

class BorrowService {
    // Ghép thông tin Sách, Độc giả, Nhân viên và dự tính tiền phạt trễ hạn cho danh sách phiếu
    async enrichBorrows(borrows) {
        if (!borrows.length) return [];

        const db = MongoDB.getDb();
        const maSachs = [...new Set(borrows.map((b) => b.MaSach).filter(Boolean))];
        const maDocGias = [...new Set(borrows.map((b) => b.MaDocGia).filter(Boolean))];
        const msnvs = [...new Set(borrows.map((b) => b.MSNV).filter(Boolean))];

        const [books, readers, staffs] = await Promise.all([
            db.collection("sach").find({ MaSach: { $in: maSachs } }).toArray(),
            db
                .collection("docgia")
                .find({ MaDocGia: { $in: maDocGias } }, { projection: { MatKhau: 0 } })
                .toArray(),
            db
                .collection("nhanvien")
                .find({ MSNV: { $in: msnvs } }, { projection: { Password: 0 } })
                .toArray(),
        ]);

        const bookMap = new Map(books.map((b) => [b.MaSach, b]));
        const readerMap = new Map(readers.map((r) => [r.MaDocGia, r]));
        const staffMap = new Map(staffs.map((s) => [s.MSNV, s]));
        const now = new Date();

        return borrows.map((borrow) => {
            const book = bookMap.get(borrow.MaSach);
            const reader = readerMap.get(borrow.MaDocGia);
            const staff = borrow.MSNV ? staffMap.get(borrow.MSNV) : null;

            const overdueDays =
                borrow.TrangThai === "DangMuon" ? calculateOverdueDays(borrow.NgayHenTra, now) : 0;

            return {
                ...borrow,
                _id: borrow._id.toString(),
                Sach: book
                    ? {
                          MaSach: book.MaSach,
                          TenSach: book.TenSach,
                          TacGia: book.TacGia,
                          HinhAnh: book.HinhAnh || "",
                          DonGia: book.DonGia,
                          SoQuyen: book.SoQuyen,
                      }
                    : null,
                DocGia: reader
                    ? {
                          MaDocGia: reader.MaDocGia,
                          HoTen: `${reader.HoLot || ""} ${reader.Ten || ""}`.trim(),
                          DienThoai: reader.DienThoai,
                          TrangThai: reader.TrangThai,
                          SoLanViPham: reader.SoLanViPham || 0,
                      }
                    : null,
                NhanVien: staff
                    ? {
                          MSNV: staff.MSNV,
                          HoTenNV: staff.HoTenNV,
                      }
                    : null,
                SoNgayTreDuKien: overdueDays,
                TienPhatDuKien: overdueDays * config.business.lateFeePerDay,
            };
        });
    }

    // Tăng số lần vi phạm và tự động chuyển DanhSachDen nếu đạt ngưỡng 3 lần
    async recordViolation(db, maDocGia) {
        const updatedReader = await db.collection("docgia").findOneAndUpdate(
            { MaDocGia: maDocGia },
            { $inc: { SoLanViPham: 1 } },
            { returnDocument: "after" }
        );

        if (!updatedReader) {
            return { soLanViPham: 0, daDuaVaoDanhSachDen: false };
        }

        let daDuaVaoDanhSachDen = false;
        if (
            updatedReader.SoLanViPham >= config.business.blacklistThreshold &&
            updatedReader.TrangThai !== "BiKhoa" &&
            updatedReader.TrangThai !== "DanhSachDen"
        ) {
            await db
                .collection("docgia")
                .updateOne({ MaDocGia: maDocGia }, { $set: { TrangThai: "DanhSachDen" } });
            daDuaVaoDanhSachDen = true;
        }

        return {
            soLanViPham: updatedReader.SoLanViPham,
            daDuaVaoDanhSachDen,
        };
    }

    // Độc giả gửi yêu cầu mượn theo giỏ (mảng MaSach) - chưa trừ tồn kho ở bước này
    async createBorrows(reqUser, payload) {
        const rawList =
            payload.maSachList ?? payload.MaSach ?? payload.books ?? [];
        const maSachList = Array.isArray(rawList)
            ? rawList.map((item) => String(item || "").trim()).filter(Boolean)
            : [String(rawList || "").trim()].filter(Boolean);

        if (!maSachList.length) {
            throw new ApiError(400, "Vui lòng chọn ít nhất 1 đầu sách để đăng ký mượn");
        }

        const uniqueMaSachs = [...new Set(maSachList)];
        if (uniqueMaSachs.length !== maSachList.length) {
            throw new ApiError(400, "Không thể đăng ký mượn trùng 2 quyển cùng 1 đầu sách");
        }

        const db = MongoDB.getDb();
        const reader = await db.collection("docgia").findOne({ MaDocGia: reqUser.code });
        if (!reader) {
            throw new ApiError(404, "Không tìm thấy thông tin độc giả");
        }
        if (reader.TrangThai === "BiKhoa") {
            throw new ApiError(403, "Tài khoản của bạn đã bị khóa");
        }
        if (reader.TrangThai === "DanhSachDen") {
            throw new ApiError(
                403,
                "Thẻ của bạn đang nằm trong danh sách đen nên tạm thời không thể mượn sách mới"
            );
        }

        const borrowCol = db.collection("theodoimuonsach");
        const activeBorrows = await borrowCol
            .find({ MaDocGia: reqUser.code, TrangThai: { $in: ACTIVE_STATUSES } })
            .toArray();

        const maxAllowed = config.business.maxActiveBorrows;
        if (activeBorrows.length + uniqueMaSachs.length > maxAllowed) {
            throw new ApiError(
                400,
                `Mỗi độc giả chỉ được tối đa ${maxAllowed} phiếu đang lưu thông (hiện có ${activeBorrows.length} phiếu)`
            );
        }

        const activeBookCodes = new Set(activeBorrows.map((b) => b.MaSach));
        const duplicateActive = uniqueMaSachs.find((code) => activeBookCodes.has(code));
        if (duplicateActive) {
            throw new ApiError(
                400,
                `Bạn đang có phiếu mượn lưu thông cho đầu sách ${duplicateActive}`
            );
        }

        const books = await db
            .collection("sach")
            .find({ MaSach: { $in: uniqueMaSachs }, DaXoa: { $ne: true } })
            .toArray();

        if (books.length !== uniqueMaSachs.length) {
            throw new ApiError(404, "Một hoặc nhiều đầu sách không tồn tại");
        }

        const outOfStockBook = books.find((b) => (b.SoQuyen || 0) <= 0);
        if (outOfStockBook) {
            throw new ApiError(400, `Sách "${outOfStockBook.TenSach}" hiện đã hết trong kho`);
        }

        const now = new Date();
        const ghiChu = String(payload.GhiChu || "Đăng ký mượn trực tuyến").trim();

        const docsToInsert = uniqueMaSachs.map((maSach) => ({
            MaDocGia: reqUser.code,
            MaSach: maSach,
            MSNV: null,
            NgayDangKy: now,
            NgayMuon: null,
            NgayHenTra: null,
            NgayTra: null,
            TrangThai: "ChoDuyet",
            SoLanGiaHan: 0,
            TienPhat: 0,
            GhiChu: ghiChu,
        }));

        const result = await borrowCol.insertMany(docsToInsert);
        const insertedIds = Object.values(result.insertedIds);
        const createdDocs = await borrowCol.find({ _id: { $in: insertedIds } }).toArray();
        const enriched = await this.enrichBorrows(createdDocs);

        const bookNames = books.map((b) => b.TenSach).join(", ");
        await notificationService.notifyActiveStaff({
            TieuDe: "Có yêu cầu mượn sách mới",
            NoiDung: `Độc giả ${reqUser.hoTen} (${reqUser.code}) vừa đăng ký mượn: ${bookNames}.`,
            LienKet: "/admin/borrows?tab=ChoDuyet",
        });

        return enriched;
    }

    async getMyBorrows(reqUser, query = {}) {
        const db = MongoDB.getDb();
        const borrowCol = db.collection("theodoimuonsach");
        const baseFilter = { MaDocGia: reqUser.code };

        const filter = { ...baseFilter };
        const trangThai = String(query.trangThai || "").trim();
        if (trangThai) {
            filter.TrangThai = trangThai;
        }

        const [rawBorrows, allMyBorrows] = await Promise.all([
            borrowCol.find(filter).sort({ NgayDangKy: -1, _id: -1 }).toArray(),
            borrowCol.find(baseFilter, { projection: { TrangThai: 1 } }).toArray(),
        ]);

        const counts = {
            TatCa: allMyBorrows.length,
            ChoDuyet: 0,
            ChoNhan: 0,
            DangMuon: 0,
            DaTra: 0,
            TuChoi: 0,
            DaHuy: 0,
            MatSach: 0,
        };
        for (const item of allMyBorrows) {
            if (counts[item.TrangThai] !== undefined) {
                counts[item.TrangThai] += 1;
            }
        }

        const borrows = await this.enrichBorrows(rawBorrows);
        return { borrows, counts };
    }

    async getAllBorrows(query = {}) {
        const db = MongoDB.getDb();
        const borrowCol = db.collection("theodoimuonsach");
        const filter = {};

        const trangThai = String(query.trangThai || "").trim();
        if (trangThai) {
            filter.TrangThai = trangThai;
        }

        if (query.overdueOnly === "true") {
            filter.TrangThai = "DangMuon";
            filter.NgayHenTra = { $lt: new Date() };
        }

        const search = String(query.search || "").trim();
        if (search) {
            const regex = new RegExp(escapeRegex(search), "i");
            const [matchedReaders, matchedBooks] = await Promise.all([
                db
                    .collection("docgia")
                    .find(
                        {
                            $or: [
                                { MaDocGia: regex },
                                { HoLot: regex },
                                { Ten: regex },
                                { DienThoai: regex },
                            ],
                        },
                        { projection: { MaDocGia: 1 } }
                    )
                    .toArray(),
                db
                    .collection("sach")
                    .find(
                        { $or: [{ MaSach: regex }, { TenSach: regex }] },
                        { projection: { MaSach: 1 } }
                    )
                    .toArray(),
            ]);

            const readerCodes = matchedReaders.map((r) => r.MaDocGia);
            const bookCodes = matchedBooks.map((b) => b.MaSach);
            filter.$or = [
                { MaDocGia: { $in: readerCodes } },
                { MaSach: { $in: bookCodes } },
            ];
        }

        const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
        const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 15));
        const skip = (page - 1) * limit;

        const [rawBorrows, total, statusStats] = await Promise.all([
            borrowCol.find(filter).sort({ NgayDangKy: -1, _id: -1 }).skip(skip).limit(limit).toArray(),
            borrowCol.countDocuments(filter),
            borrowCol.aggregate([{ $group: { _id: "$TrangThai", count: { $sum: 1 } } }]).toArray(),
        ]);

        const statusCounts = {
            ChoDuyet: 0,
            ChoNhan: 0,
            DangMuon: 0,
            DaTra: 0,
            TuChoi: 0,
            DaHuy: 0,
            MatSach: 0,
        };
        for (const stat of statusStats) {
            if (statusCounts[stat._id] !== undefined) {
                statusCounts[stat._id] = stat.count;
            }
        }

        const borrows = await this.enrichBorrows(rawBorrows);
        return {
            borrows,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(1, Math.ceil(total / limit)),
            },
            statusCounts,
        };
    }

    // Thủ thư duyệt phiếu: ChoDuyet -> ChoNhan và trừ ngay 1 quyển trong kho
    async approveBorrow(reqUser, id) {
        const borrowId = parseObjectId(id);
        const db = MongoDB.getDb();
        const borrowCol = db.collection("theodoimuonsach");
        const sachCol = db.collection("sach");

        const borrow = await borrowCol.findOne({ _id: borrowId });
        if (!borrow) {
            throw new ApiError(404, "Không tìm thấy phiếu mượn");
        }
        if (borrow.TrangThai !== "ChoDuyet") {
            throw new ApiError(400, "Chỉ có thể duyệt phiếu đang ở trạng thái Chờ duyệt");
        }

        const reader = await db.collection("docgia").findOne({ MaDocGia: borrow.MaDocGia });
        if (!reader || reader.TrangThai === "BiKhoa" || reader.TrangThai === "DanhSachDen") {
            throw new ApiError(400, "Thẻ độc giả hiện không đủ điều kiện duyệt mượn sách");
        }

        // Trừ kho atomic để tránh âm kho khi nhiều yêu cầu duyệt cùng lúc
        const bookAfterDecrement = await sachCol.findOneAndUpdate(
            { MaSach: borrow.MaSach, DaXoa: { $ne: true }, SoQuyen: { $gt: 0 } },
            { $inc: { SoQuyen: -1 } },
            { returnDocument: "after" }
        );
        if (!bookAfterDecrement) {
            throw new ApiError(400, "Đầu sách này hiện đã hết trong kho");
        }

        const updatedBorrow = await borrowCol.findOneAndUpdate(
            { _id: borrowId, TrangThai: "ChoDuyet" },
            { $set: { TrangThai: "ChoNhan", MSNV: reqUser.code } },
            { returnDocument: "after" }
        );
        if (!updatedBorrow) {
            // Hoàn kho lại nếu phiếu vừa bị xử lý đồng thời
            await sachCol.updateOne({ MaSach: borrow.MaSach }, { $inc: { SoQuyen: 1 } });
            throw new ApiError(409, "Phiếu mượn đã được xử lý trước đó");
        }

        await notificationService.create({
            MaNguoiNhan: borrow.MaDocGia,
            LoaiNguoiNhan: "DOCGIA",
            TieuDe: "Yêu cầu mượn sách đã được duyệt",
            NoiDung: `Phiếu mượn sách "${bookAfterDecrement.TenSach}" (${borrow.MaSach}) đã được duyệt. Vui lòng đến thư viện nhận sách.`,
            LienKet: "/profile?tab=ChoNhan",
        });

        const [enriched] = await this.enrichBorrows([updatedBorrow]);
        return enriched;
    }

    // Thủ thư từ chối phiếu ChoDuyet -> TuChoi (kèm lý do, không đụng tồn kho)
    async rejectBorrow(reqUser, id, payload = {}) {
        const borrowId = parseObjectId(id);
        const lyDo = String(payload.GhiChu || payload.lyDo || "").trim();
        if (!lyDo) {
            throw new ApiError(400, "Vui lòng nhập lý do từ chối phiếu mượn");
        }

        const db = MongoDB.getDb();
        const borrowCol = db.collection("theodoimuonsach");

        const updatedBorrow = await borrowCol.findOneAndUpdate(
            { _id: borrowId, TrangThai: "ChoDuyet" },
            { $set: { TrangThai: "TuChoi", MSNV: reqUser.code, GhiChu: lyDo } },
            { returnDocument: "after" }
        );

        if (!updatedBorrow) {
            const exists = await borrowCol.findOne({ _id: borrowId });
            if (!exists) throw new ApiError(404, "Không tìm thấy phiếu mượn");
            throw new ApiError(400, "Chỉ có thể từ chối phiếu đang ở trạng thái Chờ duyệt");
        }

        const book = await db.collection("sach").findOne({ MaSach: updatedBorrow.MaSach });
        await notificationService.create({
            MaNguoiNhan: updatedBorrow.MaDocGia,
            LoaiNguoiNhan: "DOCGIA",
            TieuDe: "Yêu cầu mượn sách bị từ chối",
            NoiDung: `Yêu cầu mượn sách "${book ? book.TenSach : updatedBorrow.MaSach}" bị từ chối. Lý do: ${lyDo}.`,
            LienKet: "/profile?tab=LichSu",
        });

        const [enriched] = await this.enrichBorrows([updatedBorrow]);
        return enriched;
    }

    // Thủ thư xác nhận bàn giao sách tại quầy: ChoNhan -> DangMuon, tính hạn trả +14 ngày, tăng LuotMuon
    async handoverBorrow(reqUser, id) {
        const borrowId = parseObjectId(id);
        const db = MongoDB.getDb();
        const borrowCol = db.collection("theodoimuonsach");

        const now = new Date();
        const dueDate = new Date(now.getTime() + config.business.borrowDays * DAY_MS);

        const updatedBorrow = await borrowCol.findOneAndUpdate(
            { _id: borrowId, TrangThai: "ChoNhan" },
            {
                $set: {
                    TrangThai: "DangMuon",
                    MSNV: reqUser.code,
                    NgayMuon: now,
                    NgayHenTra: dueDate,
                },
            },
            { returnDocument: "after" }
        );

        if (!updatedBorrow) {
            const exists = await borrowCol.findOne({ _id: borrowId });
            if (!exists) throw new ApiError(404, "Không tìm thấy phiếu mượn");
            throw new ApiError(400, "Chỉ có thể bàn giao phiếu đang ở trạng thái Chờ nhận");
        }

        const updatedBook = await db
            .collection("sach")
            .findOneAndUpdate(
                { MaSach: updatedBorrow.MaSach },
                { $inc: { LuotMuon: 1 } },
                { returnDocument: "after" }
            );

        await notificationService.create({
            MaNguoiNhan: updatedBorrow.MaDocGia,
            LoaiNguoiNhan: "DOCGIA",
            TieuDe: "Bàn giao sách thành công",
            NoiDung: `Bạn đã nhận sách "${updatedBook ? updatedBook.TenSach : updatedBorrow.MaSach}". Hạn trả sách: ${formatDateVi(dueDate)}.`,
            LienKet: "/profile?tab=DangMuon",
        });

        const [enriched] = await this.enrichBorrows([updatedBorrow]);
        return enriched;
    }

    // Độc giả hủy phiếu trước khi nhận sách (ChoDuyet hoặc ChoNhan)
    async cancelBorrow(reqUser, id) {
        const borrowId = parseObjectId(id);
        const db = MongoDB.getDb();
        const borrowCol = db.collection("theodoimuonsach");

        const borrow = await borrowCol.findOne({ _id: borrowId, MaDocGia: reqUser.code });
        if (!borrow) {
            throw new ApiError(404, "Không tìm thấy phiếu mượn");
        }
        if (borrow.TrangThai !== "ChoDuyet" && borrow.TrangThai !== "ChoNhan") {
            throw new ApiError(400, "Chỉ có thể hủy phiếu khi đang Chờ duyệt hoặc Chờ nhận");
        }

        const updatedBorrow = await borrowCol.findOneAndUpdate(
            { _id: borrowId, MaDocGia: reqUser.code, TrangThai: borrow.TrangThai },
            { $set: { TrangThai: "DaHuy" } },
            { returnDocument: "after" }
        );
        if (!updatedBorrow) {
            throw new ApiError(409, "Trạng thái phiếu mượn vừa thay đổi, vui lòng tải lại");
        }

        // Nếu đã duyệt giữ sách (ChoNhan) thì phải cộng hoàn lại tồn kho
        if (borrow.TrangThai === "ChoNhan") {
            await db.collection("sach").updateOne({ MaSach: borrow.MaSach }, { $inc: { SoQuyen: 1 } });
        }

        const [enriched] = await this.enrichBorrows([updatedBorrow]);
        return enriched;
    }

    // Độc giả gia hạn 1 lần (+7 ngày) khi đang mượn và chưa quá hạn
    async extendBorrow(reqUser, id) {
        const borrowId = parseObjectId(id);
        const db = MongoDB.getDb();
        const borrowCol = db.collection("theodoimuonsach");

        const reader = await db.collection("docgia").findOne({ MaDocGia: reqUser.code });
        if (!reader || reader.TrangThai === "DanhSachDen" || reader.TrangThai === "BiKhoa") {
            throw new ApiError(403, "Thẻ của bạn hiện không đủ điều kiện gia hạn sách");
        }

        const borrow = await borrowCol.findOne({ _id: borrowId, MaDocGia: reqUser.code });
        if (!borrow) {
            throw new ApiError(404, "Không tìm thấy phiếu mượn");
        }
        if (borrow.TrangThai !== "DangMuon") {
            throw new ApiError(400, "Chỉ có thể gia hạn phiếu đang ở trạng thái Đang mượn");
        }
        if ((borrow.SoLanGiaHan || 0) >= config.business.maxExtensions) {
            throw new ApiError(
                400,
                `Mỗi phiếu chỉ được gia hạn tối đa ${config.business.maxExtensions} lần`
            );
        }

        const now = new Date();
        if (!borrow.NgayHenTra || now.getTime() > new Date(borrow.NgayHenTra).getTime()) {
            throw new ApiError(400, "Phiếu mượn đã quá hạn trả, không thể gia hạn trực tuyến");
        }

        const newDueDate = new Date(
            new Date(borrow.NgayHenTra).getTime() + config.business.extendDays * DAY_MS
        );

        const updatedBorrow = await borrowCol.findOneAndUpdate(
            {
                _id: borrowId,
                MaDocGia: reqUser.code,
                TrangThai: "DangMuon",
                SoLanGiaHan: { $lt: config.business.maxExtensions },
            },
            {
                $set: { NgayHenTra: newDueDate },
                $inc: { SoLanGiaHan: 1 },
            },
            { returnDocument: "after" }
        );
        if (!updatedBorrow) {
            throw new ApiError(409, "Không thể gia hạn phiếu mượn này");
        }

        const book = await db.collection("sach").findOne({ MaSach: borrow.MaSach });
        await notificationService.create({
            MaNguoiNhan: reqUser.code,
            LoaiNguoiNhan: "DOCGIA",
            TieuDe: "Gia hạn mượn sách thành công",
            NoiDung: `Sách "${book ? book.TenSach : borrow.MaSach}" đã được gia hạn thêm ${config.business.extendDays} ngày. Hạn trả mới: ${formatDateVi(newDueDate)}.`,
            LienKet: "/profile?tab=DangMuon",
        });

        const [enriched] = await this.enrichBorrows([updatedBorrow]);
        return enriched;
    }

    // Thủ thư xác nhận trả sách: DangMuon -> DaTra, cộng kho +1, tự động tính phạt nếu trễ hạn
    async returnBorrow(reqUser, id, payload = {}) {
        const borrowId = parseObjectId(id);
        const db = MongoDB.getDb();
        const borrowCol = db.collection("theodoimuonsach");

        const borrow = await borrowCol.findOne({ _id: borrowId });
        if (!borrow) {
            throw new ApiError(404, "Không tìm thấy phiếu mượn");
        }
        if (borrow.TrangThai !== "DangMuon") {
            throw new ApiError(400, "Chỉ có thể xác nhận trả cho phiếu đang ở trạng thái Đang mượn");
        }

        const now = new Date();
        const soNgayTre = calculateOverdueDays(borrow.NgayHenTra, now);
        const tienPhat = soNgayTre * config.business.lateFeePerDay;
        const ghiChu = payload.GhiChu !== undefined ? String(payload.GhiChu).trim() : borrow.GhiChu;

        const updatedBorrow = await borrowCol.findOneAndUpdate(
            { _id: borrowId, TrangThai: "DangMuon" },
            {
                $set: {
                    TrangThai: "DaTra",
                    NgayTra: now,
                    TienPhat: tienPhat,
                    MSNV: reqUser.code,
                    GhiChu: ghiChu,
                },
            },
            { returnDocument: "after" }
        );
        if (!updatedBorrow) {
            throw new ApiError(409, "Phiếu mượn đã được xử lý trước đó");
        }

        const book = await db
            .collection("sach")
            .findOneAndUpdate(
                { MaSach: borrow.MaSach },
                { $inc: { SoQuyen: 1 } },
                { returnDocument: "after" }
            );

        let violationInfo = { soLanViPham: 0, daDuaVaoDanhSachDen: false };
        if (soNgayTre > 0) {
            violationInfo = await this.recordViolation(db, borrow.MaDocGia);
        }

        const bookTitle = book ? book.TenSach : borrow.MaSach;
        if (soNgayTre > 0) {
            const blacklistText = violationInfo.daDuaVaoDanhSachDen
                ? " Tài khoản của bạn đã đạt ngưỡng vi phạm và được chuyển vào Danh sách đen."
                : "";
            await notificationService.create({
                MaNguoiNhan: borrow.MaDocGia,
                LoaiNguoiNhan: "DOCGIA",
                TieuDe: "Xác nhận trả sách trễ hạn",
                NoiDung: `Bạn đã trả sách "${bookTitle}" trễ ${soNgayTre} ngày. Phí phạt: ${tienPhat.toLocaleString("vi-VN")}đ.${blacklistText}`,
                LienKet: "/profile?tab=LichSu",
            });
        } else {
            await notificationService.create({
                MaNguoiNhan: borrow.MaDocGia,
                LoaiNguoiNhan: "DOCGIA",
                TieuDe: "Xác nhận trả sách thành công",
                NoiDung: `Thư viện đã nhận lại sách "${bookTitle}" đúng hạn. Cảm ơn bạn!`,
                LienKet: "/profile?tab=LichSu",
            });
        }

        const [enriched] = await this.enrichBorrows([updatedBorrow]);
        return {
            borrow: enriched,
            soNgayTre,
            tienPhat,
            ...violationInfo,
        };
    }

    // Thủ thư ghi nhận mất sách: DangMuon -> MatSach, bồi thường = DonGia, không cộng lại kho
    async reportLostBorrow(reqUser, id, payload = {}) {
        const borrowId = parseObjectId(id);
        const db = MongoDB.getDb();
        const borrowCol = db.collection("theodoimuonsach");

        const borrow = await borrowCol.findOne({ _id: borrowId });
        if (!borrow) {
            throw new ApiError(404, "Không tìm thấy phiếu mượn");
        }
        if (borrow.TrangThai !== "DangMuon") {
            throw new ApiError(400, "Chỉ có thể báo mất sách cho phiếu đang ở trạng thái Đang mượn");
        }

        const book = await db.collection("sach").findOne({ MaSach: borrow.MaSach });
        const tienBoiThuong = book ? Number(book.DonGia) || 0 : 0;
        const ghiChu = String(payload.GhiChu || "Ghi nhận làm mất sách").trim();
        const now = new Date();

        const updatedBorrow = await borrowCol.findOneAndUpdate(
            { _id: borrowId, TrangThai: "DangMuon" },
            {
                $set: {
                    TrangThai: "MatSach",
                    NgayTra: now,
                    TienPhat: tienBoiThuong,
                    MSNV: reqUser.code,
                    GhiChu: ghiChu,
                },
            },
            { returnDocument: "after" }
        );
        if (!updatedBorrow) {
            throw new ApiError(409, "Phiếu mượn đã được xử lý trước đó");
        }

        // Mất sách không cộng lại vào kho, nhưng ghi nhận +1 lần vi phạm
        const violationInfo = await this.recordViolation(db, borrow.MaDocGia);
        const bookTitle = book ? book.TenSach : borrow.MaSach;
        const blacklistText = violationInfo.daDuaVaoDanhSachDen
            ? " Tài khoản của bạn đã đạt ngưỡng vi phạm và được chuyển vào Danh sách đen."
            : "";

        await notificationService.create({
            MaNguoiNhan: borrow.MaDocGia,
            LoaiNguoiNhan: "DOCGIA",
            TieuDe: "Ghi nhận mất sách và bồi thường",
            NoiDung: `Phiếu mượn sách "${bookTitle}" đã được ghi nhận mất sách. Mức bồi thường: ${tienBoiThuong.toLocaleString("vi-VN")}đ.${blacklistText}`,
            LienKet: "/profile?tab=LichSu",
        });

        const [enriched] = await this.enrichBorrows([updatedBorrow]);
        return {
            borrow: enriched,
            tienBoiThuong,
            ...violationInfo,
        };
    }
}

module.exports = new BorrowService();
