require("dotenv").config();

const config = {
    app: {
        port: Number(process.env.PORT) || 3000,
    },
    db: {
        uri: process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/quanlymuonsach",
    },
    jwt: {
        secret: process.env.JWT_SECRET || "ct449_quanlymuonsach_secret_key_2026",
        expiresIn: process.env.JWT_EXPIRES_IN || "7d",
    },
    // Quy tắc nghiệp vụ mượn - trả sách theo đặc tả CT449
    business: {
        maxActiveBorrows: 3, // Tối đa 3 phiếu đang lưu thông (ChoDuyet + ChoNhan + DangMuon)
        borrowDays: 14, // Hạn mượn mặc định 14 ngày từ lúc nhận sách tại quầy
        extendDays: 7, // Mỗi lần gia hạn cộng thêm 7 ngày
        maxExtensions: 1, // Mỗi phiếu chỉ được gia hạn tối đa 1 lần
        lateFeePerDay: 5000, // Phí phạt trả trễ 5.000đ/ngày
        blacklistThreshold: 3, // Vi phạm >= 3 lần tự động đưa vào DanhSachDen
    },
};

module.exports = config;
