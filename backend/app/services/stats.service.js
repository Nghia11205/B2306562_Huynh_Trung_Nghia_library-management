const MongoDB = require("../utils/mongodb.util");

class StatsService {
    async getOverview(query = {}) {
        const db = MongoDB.getDb();
        const monthsCount = Math.min(12, Math.max(1, Number.parseInt(query.months, 10) || 6));

        const now = new Date();
        const startMonthDate = new Date(now.getFullYear(), now.getMonth() - (monthsCount - 1), 1);

        const [
            bookStatsAgg,
            totalReaders,
            blacklistedReaders,
            borrowStatusAgg,
            overdueBorrows,
            fineStatsAgg,
            monthlyBorrowsAgg,
            topBooks,
            categoryDistribution,
        ] = await Promise.all([
            db
                .collection("sach")
                .aggregate([
                    { $match: { DaXoa: { $ne: true } } },
                    {
                        $group: {
                            _id: null,
                            tongDauSach: { $sum: 1 },
                            tongSoQuyenTonKho: { $sum: "$SoQuyen" },
                        },
                    },
                ])
                .toArray(),
            db.collection("docgia").countDocuments(),
            db.collection("docgia").countDocuments({ TrangThai: "DanhSachDen" }),
            db
                .collection("theodoimuonsach")
                .aggregate([{ $group: { _id: "$TrangThai", count: { $sum: 1 } } }])
                .toArray(),
            db.collection("theodoimuonsach").countDocuments({
                TrangThai: "DangMuon",
                NgayHenTra: { $lt: now },
            }),
            db
                .collection("theodoimuonsach")
                .aggregate([{ $group: { _id: null, tongTienPhat: { $sum: "$TienPhat" } } }])
                .toArray(),
            // Thống kê số lượt mượn theo từng tháng (không tính phiếu đã hủy hoặc bị từ chối)
            db
                .collection("theodoimuonsach")
                .aggregate([
                    { $match: { TrangThai: { $nin: ["DaHuy", "TuChoi"] } } },
                    {
                        $addFields: {
                            mocThoiGian: { $ifNull: ["$NgayMuon", "$NgayDangKy"] },
                        },
                    },
                    { $match: { mocThoiGian: { $gte: startMonthDate } } },
                    {
                        $group: {
                            _id: {
                                year: { $year: "$mocThoiGian" },
                                month: { $month: "$mocThoiGian" },
                            },
                            count: { $sum: 1 },
                        },
                    },
                    { $sort: { "_id.year": 1, "_id.month": 1 } },
                ])
                .toArray(),
            db
                .collection("sach")
                .find(
                    { DaXoa: { $ne: true } },
                    { projection: { MaSach: 1, TenSach: 1, TacGia: 1, LuotMuon: 1, SoQuyen: 1 } }
                )
                .sort({ LuotMuon: -1, MaSach: 1 })
                .limit(5)
                .toArray(),
            db
                .collection("sach")
                .aggregate([
                    { $match: { DaXoa: { $ne: true } } },
                    { $group: { _id: "$MaTheLoai", count: { $sum: 1 } } },
                    {
                        $lookup: {
                            from: "theloai",
                            localField: "_id",
                            foreignField: "MaTheLoai",
                            as: "theLoaiInfo",
                        },
                    },
                    {
                        $project: {
                            _id: 0,
                            MaTheLoai: "$_id",
                            TenTheLoai: {
                                $ifNull: [{ $arrayElemAt: ["$theLoaiInfo.TenTheLoai", 0] }, "$_id"],
                            },
                            count: 1,
                        },
                    },
                    { $sort: { count: -1, MaTheLoai: 1 } },
                ])
                .toArray(),
        ]);

        const statusDistribution = {
            ChoDuyet: 0,
            ChoNhan: 0,
            DangMuon: 0,
            DaTra: 0,
            TuChoi: 0,
            DaHuy: 0,
            MatSach: 0,
        };
        for (const item of borrowStatusAgg) {
            if (statusDistribution[item._id] !== undefined) {
                statusDistribution[item._id] = item.count;
            }
        }

        // Điền đầy đủ các tháng liên tục kể cả tháng chưa có lượt mượn nào
        const monthlyMap = new Map(
            monthlyBorrowsAgg.map((item) => [
                `${item._id.year}-${String(item._id.month).padStart(2, "0")}`,
                item.count,
            ])
        );
        const monthlyBorrows = [];
        for (let i = monthsCount - 1; i >= 0; i -= 1) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const year = d.getFullYear();
            const month = String(d.getMonth() + 1).padStart(2, "0");
            const key = `${year}-${month}`;
            monthlyBorrows.push({
                month: key,
                label: `${month}/${year}`,
                count: monthlyMap.get(key) || 0,
            });
        }

        const bookSummary = bookStatsAgg[0] || { tongDauSach: 0, tongSoQuyenTonKho: 0 };
        const fineSummary = fineStatsAgg[0] || { tongTienPhat: 0 };

        return {
            summary: {
                tongDauSach: bookSummary.tongDauSach,
                tongSoQuyenTonKho: bookSummary.tongSoQuyenTonKho,
                tongDocGia: totalReaders,
                docGiaDanhSachDen: blacklistedReaders,
                phieuChoDuyet: statusDistribution.ChoDuyet,
                phieuChoNhan: statusDistribution.ChoNhan,
                phieuDangMuon: statusDistribution.DangMuon,
                phieuQuaHan: overdueBorrows,
                tongTienPhat: fineSummary.tongTienPhat,
            },
            monthlyBorrows,
            topBooks: topBooks.map((b) => ({
                ...b,
                _id: b._id.toString(),
            })),
            statusDistribution,
            categoryDistribution,
        };
    }
}

module.exports = new StatsService();
