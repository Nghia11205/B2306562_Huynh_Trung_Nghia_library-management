const { ObjectId } = require("mongodb");
const ApiError = require("../utils/api-error");
const MongoDB = require("../utils/mongodb.util");

// Chỉ độc giả từng nhận sách mới được phép đánh giá (không tính phiếu bị từ chối/hủy)
const ELIGIBLE_BORROW_STATUSES = ["DangMuon", "DaTra", "MatSach"];

function buildSummary(reviews) {
    const phanBoSao = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    if (!reviews.length) {
        return { diemTrungBinh: 0, soLuotDanhGia: 0, phanBoSao };
    }

    let totalStars = 0;
    for (const r of reviews) {
        const star = Number(r.SoSao);
        if (phanBoSao[star] !== undefined) {
            phanBoSao[star] += 1;
            totalStars += star;
        }
    }

    return {
        diemTrungBinh: Number((totalStars / reviews.length).toFixed(1)),
        soLuotDanhGia: reviews.length,
        phanBoSao,
    };
}

class ReviewService {
    async resolveActiveBook(maSachOrId) {
        const clean = String(maSachOrId || "").trim();
        const query = ObjectId.isValid(clean)
            ? { $or: [{ _id: new ObjectId(clean) }, { MaSach: clean }], DaXoa: { $ne: true } }
            : { MaSach: clean, DaXoa: { $ne: true } };

        const book = await MongoDB.getDb().collection("sach").findOne(query);
        if (!book) {
            throw new ApiError(404, "Không tìm thấy thông tin sách");
        }
        return book;
    }

    async enrichAndSummarize(db, maSach) {
        const reviews = await db
            .collection("danhgia")
            .find({ MaSach: maSach })
            .sort({ NgayDanhGia: -1, _id: -1 })
            .toArray();

        const readerCodes = [...new Set(reviews.map((r) => r.MaDocGia).filter(Boolean))];
        const readers = readerCodes.length
            ? await db
                  .collection("docgia")
                  .find(
                      { MaDocGia: { $in: readerCodes } },
                      { projection: { MaDocGia: 1, HoLot: 1, Ten: 1, AnhDaiDien: 1 } }
                  )
                  .toArray()
            : [];

        const readerMap = new Map(readers.map((r) => [r.MaDocGia, r]));

        const enriched = reviews.map((review) => {
            const reader = readerMap.get(review.MaDocGia);
            return {
                ...review,
                _id: review._id.toString(),
                TenDocGia: reader ? `${reader.HoLot || ""} ${reader.Ten || ""}`.trim() : review.MaDocGia,
                AnhDaiDien: reader ? reader.AnhDaiDien || "" : "",
            };
        });

        return {
            reviews: enriched,
            summary: buildSummary(reviews),
        };
    }

    async getReviewsByBook(maSachOrId, optionalUser = null) {
        const book = await this.resolveActiveBook(maSachOrId);
        const db = MongoDB.getDb();

        const { reviews, summary } = await this.enrichAndSummarize(db, book.MaSach);

        let hasReviewed = false;
        let canReview = false;

        if (optionalUser && optionalUser.userType === "DOCGIA") {
            const [reader, existingReview, borrowedRecord] = await Promise.all([
                db
                    .collection("docgia")
                    .findOne({ MaDocGia: optionalUser.code }, { projection: { TrangThai: 1 } }),
                db.collection("danhgia").findOne({ MaSach: book.MaSach, MaDocGia: optionalUser.code }),
                db.collection("theodoimuonsach").findOne({
                    MaSach: book.MaSach,
                    MaDocGia: optionalUser.code,
                    TrangThai: { $in: ELIGIBLE_BORROW_STATUSES },
                }),
            ]);

            hasReviewed = Boolean(existingReview);
            canReview = Boolean(reader && reader.TrangThai !== "BiKhoa") && Boolean(borrowedRecord) && !hasReviewed;
        }

        return {
            reviews,
            summary,
            canReview,
            hasReviewed,
        };
    }

    async createReview(reqUser, maSachOrId, payload = {}) {
        const book = await this.resolveActiveBook(maSachOrId);

        const soSao = Number(payload.SoSao);
        if (!Number.isInteger(soSao) || soSao < 1 || soSao > 5) {
            throw new ApiError(400, "Số sao đánh giá phải là số nguyên từ 1 đến 5");
        }

        const noiDung = String(payload.NoiDung || "").trim();
        if (!noiDung) {
            throw new ApiError(400, "Vui lòng nhập nội dung nhận xét");
        }
        if (noiDung.length > 1000) {
            throw new ApiError(400, "Nội dung nhận xét tối đa 1000 ký tự");
        }

        const db = MongoDB.getDb();

        // Ràng buộc nghiệp vụ: Chỉ độc giả đã từng mượn sách này mới được đánh giá
        const hasBorrowed = await db.collection("theodoimuonsach").findOne({
            MaSach: book.MaSach,
            MaDocGia: reqUser.code,
            TrangThai: { $in: ELIGIBLE_BORROW_STATUSES },
        });
        if (!hasBorrowed) {
            throw new ApiError(403, "Chỉ độc giả đã từng mượn cuốn sách này mới có thể đánh giá");
        }

        const reviewCol = db.collection("danhgia");
        const existing = await reviewCol.findOne({ MaSach: book.MaSach, MaDocGia: reqUser.code });
        if (existing) {
            throw new ApiError(409, "Bạn đã đánh giá cuốn sách này rồi");
        }

        const newReview = {
            MaSach: book.MaSach,
            MaDocGia: reqUser.code,
            SoSao: soSao,
            NoiDung: noiDung,
            NgayDanhGia: new Date(),
        };

        const result = await reviewCol.insertOne(newReview);
        const { summary } = await this.enrichAndSummarize(db, book.MaSach);

        return {
            review: {
                ...newReview,
                _id: result.insertedId.toString(),
                TenDocGia: reqUser.hoTen,
            },
            summary,
        };
    }

    async deleteReview(reqUser, maSachOrId, reviewId) {
        const cleanReviewId = String(reviewId || "").trim();
        if (!ObjectId.isValid(cleanReviewId)) {
            throw new ApiError(400, "Mã đánh giá không hợp lệ");
        }

        const book = await this.resolveActiveBook(maSachOrId);
        const db = MongoDB.getDb();
        const reviewCol = db.collection("danhgia");

        const review = await reviewCol.findOne({
            _id: new ObjectId(cleanReviewId),
            MaSach: book.MaSach,
        });
        if (!review) {
            throw new ApiError(404, "Không tìm thấy đánh giá");
        }

        const isOwner = reqUser.userType === "DOCGIA" && review.MaDocGia === reqUser.code;
        const isStaff = reqUser.role === "STAFF" || reqUser.role === "ADMIN";
        if (!isOwner && !isStaff) {
            throw new ApiError(403, "Bạn không có quyền xóa đánh giá này");
        }

        await reviewCol.deleteOne({ _id: review._id });
        const { summary } = await this.enrichAndSummarize(db, book.MaSach);

        return {
            message: "Đã xóa đánh giá",
            summary,
        };
    }
}

module.exports = new ReviewService();
