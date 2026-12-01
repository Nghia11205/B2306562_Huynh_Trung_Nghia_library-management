const app = require("./app");
const config = require("./app/config");
const MongoDB = require("./app/utils/mongodb.util");

async function startServer() {
    try {
        await MongoDB.connect(config.db.uri);
        await MongoDB.ensureIndexes();
        console.log("Đã kết nối thành công tới MongoDB:", config.db.uri);

        const port = config.app.port;
        const server = app.listen(port, () => {
            console.log(`Server đang chạy tại http://localhost:${port}`);
        });

        process.on("SIGINT", async () => {
            console.log("\nĐang dừng server và đóng kết nối MongoDB...");
            server.close(async () => {
                await MongoDB.close();
                process.exit(0);
            });
        });
    } catch (error) {
        console.error("Không thể kết nối MongoDB hoặc khởi động server:", error.message);
        console.error("Hãy kiểm tra lại dịch vụ MongoDB đã chạy ở cổng 27017 chưa.");
        process.exit(1);
    }
}

startServer();

