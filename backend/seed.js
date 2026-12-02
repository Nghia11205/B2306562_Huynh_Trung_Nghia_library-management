const bcrypt = require("bcryptjs");
const config = require("./app/config");
const MongoDB = require("./app/utils/mongodb.util");

async function seedDatabase() {
    try {
        await MongoDB.connect(config.db.uri);
        const db = MongoDB.getDb();

        console.log("Đang dọn dẹp dữ liệu cũ trong database:", db.databaseName);
        const collectionNames = [
            "nhaxuatban",
            "theloai",
            "sach",
            "docgia",
            "nhanvien",
            "theodoimuonsach",
            "danhgia",
            "thongbao",
        ];

        await Promise.all(collectionNames.map((name) => db.collection(name).deleteMany({})));
        await MongoDB.ensureIndexes();

        const now = new Date();
        const saltRounds = 10;

        const [adminPass, staffPass, readerPass] = await Promise.all([
            bcrypt.hash("admin123", saltRounds),
            bcrypt.hash("staff123", saltRounds),
            bcrypt.hash("123456", saltRounds),
        ]);

        // 1. Nhân viên (1 ADMIN, 1 STAFF) - Lưu ý trường Password & SoDienThoai theo lược đồ gốc
        const nhanVienData = [
            {
                MSNV: "NV-0001",
                HoTenNV: "Nguyễn Văn Quản Trị",
                Password: adminPass,
                ChucVu: "ADMIN",
                DiaChi: "Quận Ninh Kiều, TP. Cần Thơ",
                SoDienThoai: "0901000001",
                TrangThai: "HoatDong",
                CreatedAt: now,
            },
            {
                MSNV: "NV-0002",
                HoTenNV: "Trần Thị Thu Thư",
                Password: staffPass,
                ChucVu: "STAFF",
                DiaChi: "Quận Cái Răng, TP. Cần Thơ",
                SoDienThoai: "0901000002",
                TrangThai: "HoatDong",
                CreatedAt: now,
            },
        ];
        await db.collection("nhanvien").insertMany(nhanVienData);

        // 2. Độc giả (2 tài khoản mẫu) - Lưu ý trường DienThoai & MatKhau
        const docGiaData = [
            {
                MaDocGia: "DG-00001",
                HoLot: "Lê Minh",
                Ten: "Khoa",
                NgaySinh: new Date("2004-05-15"),
                Phai: "Nam",
                DiaChi: "Đường 3/2, Xuân Khánh, Ninh Kiều, Cần Thơ",
                DienThoai: "0912345678",
                Email: "khoa.lm@student.ctu.edu.vn",
                MatKhau: readerPass,
                TrangThai: "HoatDong",
                SoLanViPham: 0,
                AnhDaiDien: "",
                CreatedAt: now,
            },
            {
                MaDocGia: "DG-00002",
                HoLot: "Phạm Ngọc",
                Ten: "Hân",
                NgaySinh: new Date("2005-09-20"),
                Phai: "Nữ",
                DiaChi: "Đường Mậu Thân, An Hòa, Ninh Kiều, Cần Thơ",
                DienThoai: "0987654321",
                Email: "han.pn@student.ctu.edu.vn",
                MatKhau: readerPass,
                TrangThai: "HoatDong",
                SoLanViPham: 0,
                AnhDaiDien: "",
                CreatedAt: now,
            },
        ];
        await db.collection("docgia").insertMany(docGiaData);

        // 3. Nhà xuất bản (4 NXB Việt Nam)
        const nhaXuatBanData = [
            {
                MaNXB: "NXB-0001",
                TenNXB: "Nhà Xuất Bản Trẻ",
                DiaChi: "161B Lý Chính Thắng, Quận 3, TP. Hồ Chí Minh",
                CreatedAt: now,
            },
            {
                MaNXB: "NXB-0002",
                TenNXB: "Nhà Xuất Bản Kim Đồng",
                DiaChi: "55 Quang Trung, Hai Bà Trưng, Hà Nội",
                CreatedAt: now,
            },
            {
                MaNXB: "NXB-0003",
                TenNXB: "Nhà Xuất Bản Giáo Dục Việt Nam",
                DiaChi: "81 Trần Hưng Đạo, Hoàn Kiếm, Hà Nội",
                CreatedAt: now,
            },
            {
                MaNXB: "NXB-0004",
                TenNXB: "Nhà Xuất Bản Tổng Hợp TP.HCM",
                DiaChi: "62 Nguyễn Thị Minh Khai, Quận 1, TP. Hồ Chí Minh",
                CreatedAt: now,
            },
        ];
        await db.collection("nhaxuatban").insertMany(nhaXuatBanData);

        // 4. Thể loại (5 thể loại)
        const theLoaiData = [
            {
                MaTheLoai: "TL-001",
                TenTheLoai: "Văn học Việt Nam",
                MoTa: "Tiểu thuyết, truyện ngắn, hồi ký của tác giả Việt Nam.",
            },
            {
                MaTheLoai: "TL-002",
                TenTheLoai: "Văn học nước ngoài",
                MoTa: "Tác phẩm văn học dịch kinh điển và đương đại thế giới.",
            },
            {
                MaTheLoai: "TL-003",
                TenTheLoai: "Khoa học & Công nghệ",
                MoTa: "Sách phổ biến kiến thức khoa học tự nhiên và công nghệ.",
            },
            {
                MaTheLoai: "TL-004",
                TenTheLoai: "Kỹ năng & Phát triển bản thân",
                MoTa: "Sách rèn luyện kỹ năng giao tiếp, tư duy và định hướng nghề nghiệp.",
            },
            {
                MaTheLoai: "TL-005",
                TenTheLoai: "Giáo trình & Học thuật",
                MoTa: "Tài liệu học tập, giáo trình đại học và chuyên khảo.",
            },
        ];
        await db.collection("theloai").insertMany(theLoaiData);

        // 5. Đầu sách (10 đầu sách tiếng Việt phổ biến)
        const sachData = [
            {
                MaSach: "SACH-0001",
                TenSach: "Mắt Biếc",
                DonGia: 110000,
                SoQuyen: 5,
                NamXuatBan: 2019,
                MaNXB: "NXB-0001",
                TacGia: "Nguyễn Nhật Ánh",
                MaTheLoai: "TL-001",
                HinhAnh: "/covers/SACH-0001.jpg",
                MoTa: "Câu chuyện tình cảm tuổi học trò trong sáng và nhiều hoài niệm của Ngạn và Hà Lan ở làng Đo Đo.",
                LuotMuon: 1,
                DaXoa: false,
                CreatedAt: now,
            },
            {
                MaSach: "SACH-0002",
                TenSach: "Cho Tôi Xin Một Vé Đi Tuổi Thơ",
                DonGia: 85000,
                SoQuyen: 4,
                NamXuatBan: 2021,
                MaNXB: "NXB-0001",
                TacGia: "Nguyễn Nhật Ánh",
                MaTheLoai: "TL-001",
                HinhAnh: "/covers/SACH-0002.jpg",
                MoTa: "Những mảnh ký ức hồn nhiên, dí dỏm về thế giới trẻ thơ qua góc nhìn của cậu bé cu Mùi.",
                LuotMuon: 0,
                DaXoa: false,
                CreatedAt: now,
            },
            {
                MaSach: "SACH-0003",
                TenSach: "Dế Mèn Phiêu Lưu Ký",
                DonGia: 75000,
                SoQuyen: 6,
                NamXuatBan: 2020,
                MaNXB: "NXB-0002",
                TacGia: "Tô Hoài",
                MaTheLoai: "TL-001",
                HinhAnh: "/covers/SACH-0003.jpg",
                MoTa: "Hành trình trưởng thành và phiêu lưu qua thế giới loài vật đầy bài học nhân văn của Dế Mèn.",
                LuotMuon: 0,
                DaXoa: false,
                CreatedAt: now,
            },
            {
                MaSach: "SACH-0004",
                TenSach: "Nhà Giả Kim",
                DonGia: 79000,
                SoQuyen: 5,
                NamXuatBan: 2020,
                MaNXB: "NXB-0001",
                TacGia: "Paulo Coelho",
                MaTheLoai: "TL-002",
                HinhAnh: "/covers/SACH-0004.jpg",
                MoTa: "Chuyến phiêu lưu theo đuổi vận mệnh và lắng nghe trái tim của chàng chăn cừu Santiago.",
                LuotMuon: 1,
                DaXoa: false,
                CreatedAt: now,
            },
            {
                MaSach: "SACH-0005",
                TenSach: "Hoàng Tử Bé",
                DonGia: 68000,
                SoQuyen: 4,
                NamXuatBan: 2022,
                MaNXB: "NXB-0002",
                TacGia: "Antoine de Saint-Exupéry",
                MaTheLoai: "TL-002",
                HinhAnh: "/covers/SACH-0005.jpg",
                MoTa: "Tác phẩm kinh điển về tình bạn, tình yêu và cách nhìn thế giới bằng trái tim thuần khiết.",
                LuotMuon: 0,
                DaXoa: false,
                CreatedAt: now,
            },
            {
                MaSach: "SACH-0006",
                TenSach: "Đắc Nhân Tâm",
                DonGia: 86000,
                SoQuyen: 7,
                NamXuatBan: 2021,
                MaNXB: "NXB-0004",
                TacGia: "Dale Carnegie",
                MaTheLoai: "TL-004",
                HinhAnh: "/covers/SACH-0006.jpg",
                MoTa: "Nghệ thuật giao tiếp, ứng xử khéo léo và tạo dựng thiện cảm bền vững trong cuộc sống.",
                LuotMuon: 0,
                DaXoa: false,
                CreatedAt: now,
            },
            {
                MaSach: "SACH-0007",
                TenSach: "Tuổi Trẻ Đáng Giá Bao Nhiêu?",
                DonGia: 90000,
                SoQuyen: 3,
                NamXuatBan: 2018,
                MaNXB: "NXB-0001",
                TacGia: "Rosie Nguyễn",
                MaTheLoai: "TL-004",
                HinhAnh: "/covers/SACH-0007.jpg",
                MoTa: "Chia sẻ thực tế dành cho người trẻ về việc tự học, trải nghiệm và tìm kiếm đam mê.",
                LuotMuon: 0,
                DaXoa: false,
                CreatedAt: now,
            },
            {
                MaSach: "SACH-0008",
                TenSach: "Lược Sử Thời Gian",
                DonGia: 115000,
                SoQuyen: 3,
                NamXuatBan: 2019,
                MaNXB: "NXB-0001",
                TacGia: "Stephen Hawking",
                MaTheLoai: "TL-003",
                HinhAnh: "/covers/SACH-0008.jpg",
                MoTa: "Giải thích dễ hiểu các khái niệm vũ trụ học, lỗ đen, Big Bang và bản chất thời gian.",
                LuotMuon: 0,
                DaXoa: false,
                CreatedAt: now,
            },
            {
                MaSach: "SACH-0009",
                TenSach: "Giáo Trình Phát Triển Ứng Dụng Web",
                DonGia: 65000,
                SoQuyen: 8,
                NamXuatBan: 2023,
                MaNXB: "NXB-0003",
                TacGia: "Bộ môn Công nghệ Phần mềm",
                MaTheLoai: "TL-005",
                HinhAnh: "/covers/SACH-0009.jpg",
                MoTa: "Tài liệu giảng dạy kiến trúc web hiện đại, RESTful API, cơ sở dữ liệu và frontend SPA.",
                LuotMuon: 1,
                DaXoa: false,
                CreatedAt: now,
            },
            {
                MaSach: "SACH-0010",
                TenSach: "Cấu Trúc Dữ Liệu và Giải Thuật",
                DonGia: 72000,
                SoQuyen: 6,
                NamXuatBan: 2022,
                MaNXB: "NXB-0003",
                TacGia: "Đỗ Xuân Lôi",
                MaTheLoai: "TL-005",
                HinhAnh: "/covers/SACH-0010.jpg",
                MoTa: "Giáo trình nền tảng về danh sách, cây, đồ thị và phân tích độ phức tạp thuật toán.",
                LuotMuon: 0,
                DaXoa: false,
                CreatedAt: now,
            },
        ];
        await db.collection("sach").insertMany(sachData);

        // 6. Dữ liệu giao dịch mượn trả mẫu (2 phiếu đã trả, 1 phiếu đang mượn)
        const dayMs = 24 * 60 * 60 * 1000;
        const borrowDate1 = new Date(now.getTime() - 25 * dayMs);
        const dueDate1 = new Date(borrowDate1.getTime() + 14 * dayMs);
        const returnDate1 = new Date(borrowDate1.getTime() + 10 * dayMs);

        const borrowDate2 = new Date(now.getTime() - 18 * dayMs);
        const dueDate2 = new Date(borrowDate2.getTime() + 14 * dayMs);
        const returnDate2 = new Date(borrowDate2.getTime() + 12 * dayMs);

        const borrowDate3 = new Date(now.getTime() - 3 * dayMs);
        const dueDate3 = new Date(borrowDate3.getTime() + 14 * dayMs);

        const theoDoiMuonSachData = [
            {
                MaDocGia: "DG-00001",
                MaSach: "SACH-0001",
                MSNV: "NV-0002",
                NgayDangKy: new Date(borrowDate1.getTime() - dayMs),
                NgayMuon: borrowDate1,
                NgayHenTra: dueDate1,
                NgayTra: returnDate1,
                TrangThai: "DaTra",
                SoLanGiaHan: 0,
                TienPhat: 0,
                GhiChu: "Đăng ký mượn trực tuyến",
            },
            {
                MaDocGia: "DG-00002",
                MaSach: "SACH-0004",
                MSNV: "NV-0002",
                NgayDangKy: new Date(borrowDate2.getTime() - dayMs),
                NgayMuon: borrowDate2,
                NgayHenTra: dueDate2,
                NgayTra: returnDate2,
                TrangThai: "DaTra",
                SoLanGiaHan: 0,
                TienPhat: 0,
                GhiChu: "Đăng ký mượn trực tuyến",
            },
            {
                MaDocGia: "DG-00001",
                MaSach: "SACH-0009",
                MSNV: "NV-0002",
                NgayDangKy: new Date(borrowDate3.getTime() - dayMs),
                NgayMuon: borrowDate3,
                NgayHenTra: dueDate3,
                NgayTra: null,
                TrangThai: "DangMuon",
                SoLanGiaHan: 0,
                TienPhat: 0,
                GhiChu: "Phục vụ ôn tập học phần CT449",
            },
        ];
        await db.collection("theodoimuonsach").insertMany(theoDoiMuonSachData);

        // 7. Đánh giá mẫu (từ độc giả đã từng mượn sách)
        const danhGiaData = [
            {
                MaSach: "SACH-0001",
                MaDocGia: "DG-00001",
                SoSao: 5,
                NoiDung: "Sách in đẹp, giấy tốt và câu chuyện rất cảm động.",
                NgayDanhGia: returnDate1,
            },
            {
                MaSach: "SACH-0004",
                MaDocGia: "DG-00002",
                SoSao: 5,
                NoiDung: "Cuốn sách ngắn gọn nhưng truyền cảm hứng rất tích cực.",
                NgayDanhGia: returnDate2,
            },
        ];
        await db.collection("danhgia").insertMany(danhGiaData);

        // 8. Thông báo mẫu
        const thongBaoData = [
            {
                MaNguoiNhan: "DG-00001",
                LoaiNguoiNhan: "DOCGIA",
                TieuDe: "Bàn giao sách thành công",
                NoiDung: "Bạn đã nhận sách Giáo Trình Phát Triển Ứng Dụng Web (SACH-0009). Vui lòng trả đúng hạn.",
                LienKet: "/profile?tab=DangMuon",
                DaDoc: false,
                ThoiGian: borrowDate3,
            },
            {
                MaNguoiNhan: "NV-0002",
                LoaiNguoiNhan: "NHANVIEN",
                TieuDe: "Khởi tạo dữ liệu hệ thống",
                NoiDung: "Dữ liệu danh mục sách và độc giả ban đầu đã sẵn sàng phục vụ.",
                LienKet: "/admin",
                DaDoc: false,
                ThoiGian: now,
            },
        ];
        await db.collection("thongbao").insertMany(thongBaoData);

        console.log("\n=== SEED DỮ LIỆU THÀNH CÔNG ===");
        console.table([
            { VaiTro: "Quản trị viên (ADMIN)", Ma: "NV-0001", SoDienThoai: "0901000001", MatKhau: "admin123" },
            { VaiTro: "Thủ thư (STAFF)", Ma: "NV-0002", SoDienThoai: "0901000002", MatKhau: "staff123" },
            { VaiTro: "Độc giả (USER)", Ma: "DG-00001", SoDienThoai: "0912345678", MatKhau: "123456" },
            { VaiTro: "Độc giả (USER)", Ma: "DG-00002", SoDienThoai: "0987654321", MatKhau: "123456" },
        ]);
    } catch (error) {
        console.error("Lỗi khi seed dữ liệu:", error.message);
        process.exitCode = 1;
    } finally {
        await MongoDB.close();
    }
}

seedDatabase();

