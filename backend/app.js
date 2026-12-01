const path = require("path");
const express = require("express");
const cors = require("cors");
const MongoDB = require("./app/utils/mongodb.util");
const { notFoundHandler, errorHandler } = require("./app/middlewares/error.middleware");
const authRouter = require("./app/routes/auth.route");
const publisherRouter = require("./app/routes/publisher.route");
const categoryRouter = require("./app/routes/category.route");
const bookRouter = require("./app/routes/book.route");
const notificationRouter = require("./app/routes/notification.route");
const borrowRouter = require("./app/routes/borrow.route");
const userRouter = require("./app/routes/user.route");
const statsRouter = require("./app/routes/stats.route");

const app = express();

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Phục vụ tĩnh thư mục lưu ảnh bìa sách và ảnh đại diện
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

app.get("/", (req, res) => {
    res.json({
        message: "Chào mừng đến với API Hệ thống Quản lý Mượn Sách Thư Viện (CT449).",
    });
});

// Endpoint kiểm tra kết nối MongoDB và thống kê số bản ghi hiện có
app.get("/api/health", async (req, res, next) => {
    try {
        const db = MongoDB.getDb();
        await db.command({ ping: 1 });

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

        const countsEntries = await Promise.all(
            collectionNames.map(async (name) => [name, await db.collection(name).countDocuments()])
        );

        res.json({
            status: "ok",
            database: db.databaseName,
            collections: Object.fromEntries(countsEntries),
        });
    } catch (error) {
        next(error);
    }
});

app.use("/api/auth", authRouter);
app.use("/api/publishers", publisherRouter);
app.use("/api/categories", categoryRouter);
app.use("/api/books", bookRouter);
app.use("/api/notifications", notificationRouter);
app.use("/api/borrows", borrowRouter);
app.use("/api/users", userRouter);
app.use("/api/stats", statsRouter);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;

