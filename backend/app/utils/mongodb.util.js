const { MongoClient } = require("mongodb");

class MongoDB {
    static client = null;

    static connect = async (uri) => {
        if (this.client) return this.client;
        const client = new MongoClient(uri);
        await client.connect();
        this.client = client;
        return this.client;
    };

    static getDb = () => {
        if (!this.client) {
            throw new Error("Chưa kết nối đến MongoDB!");
        }
        return this.client.db();
    };

    static close = async () => {
        if (this.client) {
            await this.client.close();
            this.client = null;
        }
    };

    // Tạo unique index cho các mã nghiệp vụ và index hỗ trợ truy vấn nhanh
    static ensureIndexes = async () => {
        const db = this.getDb();

        await Promise.all([
            db.collection("nhaxuatban").createIndex({ MaNXB: 1 }, { unique: true }),
            db.collection("theloai").createIndex({ MaTheLoai: 1 }, { unique: true }),
            db.collection("sach").createIndex({ MaSach: 1 }, { unique: true }),
            db.collection("sach").createIndex({ MaNXB: 1 }),
            db.collection("sach").createIndex({ MaTheLoai: 1 }),
            db.collection("docgia").createIndex({ MaDocGia: 1 }, { unique: true }),
            db.collection("docgia").createIndex({ DienThoai: 1 }, { unique: true }),
            db.collection("nhanvien").createIndex({ MSNV: 1 }, { unique: true }),
            db.collection("nhanvien").createIndex({ SoDienThoai: 1 }, { unique: true }),
            db.collection("theodoimuonsach").createIndex({ MaDocGia: 1, TrangThai: 1 }),
            db.collection("theodoimuonsach").createIndex({ MaSach: 1, TrangThai: 1 }),
            // Mỗi độc giả chỉ đánh giá 1 lần cho mỗi đầu sách
            db.collection("danhgia").createIndex({ MaSach: 1, MaDocGia: 1 }, { unique: true }),
            db.collection("thongbao").createIndex({ MaNguoiNhan: 1, LoaiNguoiNhan: 1, ThoiGian: -1 }),
        ]);
    };
}

module.exports = MongoDB;
