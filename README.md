# Hệ thống Quản lý Mượn Sách Thư Viện (CT449)

Ứng dụng web xây dựng theo kiến trúc **MEVN Stack (MongoDB – Express.js – Vue.js 3 – Node.js)** phục vụ đồ án học phần **CT449 — Phát triển ứng dụng Web** (Trường Công nghệ Thông tin & Truyền thông, Đại học Cần Thơ).

---

## 1. Công nghệ sử dụng

- **Backend (`/backend`):**
  - **Node.js & Express.js:** Xây dựng RESTful API chuẩn JSON theo kiến trúc phân lớp (`routes` → `controllers` → `services`).
  - **MongoDB Native Driver (`mongodb`):** Kết nối và truy vấn trực tiếp MongoDB không qua ODM, đúng giáo trình CT449.
  - **Bảo mật & Tiện ích:** `bcryptjs` (băm mật khẩu), `jsonwebtoken` (JWT xác thực & phân quyền), `multer` (upload ảnh bìa sách cục bộ), `cors`, `dotenv`.
- **Frontend (`/frontend`):**
  - **Vue 3 (Composition API `<script setup>`) + Vite:** Giao diện Single-Page Application (SPA) phản hồi nhanh, hỗ trợ code-splitting theo từng route.
  - **Vue Router 4 & Pinia:** Điều hướng kèm Navigation Guards phân quyền và quản lý trạng thái đăng nhập / giỏ mượn sách.
  - **Axios & UI:** Axios Interceptor tự động gắn Bearer Token; Bootstrap 5, Bootstrap Icons và `chart.js` / `vue-chartjs`.

---

## 2. Cơ sở dữ liệu MongoDB (`quanlymuonsach`)

Sử dụng **5 collection cốt lõi** theo lược đồ bài toán và **3 collection mở rộng**:

1. `docgia`: Hồ sơ độc giả, thông tin đăng nhập (`DienThoai`, `MatKhau`), trạng thái thẻ (`HoatDong`, `BiKhoa`, `DanhSachDen`) và `SoLanViPham`.
2. `nhanvien`: Tài khoản Thủ thư (`STAFF`) và Quản trị viên (`ADMIN`), đăng nhập bằng `SoDienThoai` & `Password`.
3. `nhaxuatban`: Danh mục nhà xuất bản (`MaNXB`, `TenNXB`, `DiaChi`).
4. `sach`: Đầu sách, đơn giá bồi thường, số quyển tồn kho, lượt mượn, ảnh bìa và cờ xóa mềm `DaXoa`.
5. `theodoimuonsach`: Vòng đời phiếu mượn (`ChoDuyet` → `ChoNhan` → `DangMuon` → `DaTra` / `MatSach` / `TuChoi` / `DaHuy`), hạn trả, gia hạn và tiền phạt.
6. `theloai` *(mở rộng)*: Danh mục thể loại sách.
7. `danhgia` *(mở rộng)*: Đánh giá 1–5 sao và nhận xét (chỉ độc giả từng mượn sách mới được đánh giá).
8. `thongbao` *(mở rộng)*: Thông báo tự động cho độc giả và nhân viên khi phát sinh giao dịch.

---

## 3. Chức năng & Quy tắc nghiệp vụ chính

- **Khách vãng lai (Guest):** Tra cứu, tìm kiếm theo từ khóa/mã sách/tác giả, lọc theo NXB, thể loại, tồn kho, xem chi tiết và đánh giá sách.
- **Độc giả (`USER`):** Đăng ký thẻ, đăng nhập, thêm sách vào **Giỏ mượn** (tối đa **3 phiếu đang lưu thông** cùng lúc, không mượn trùng đầu sách), theo dõi trạng thái phiếu, hủy phiếu trước khi nhận, **gia hạn 1 lần (+7 ngày)**, đánh giá sách đã mượn, xem thông báo và cập nhật hồ sơ.
- **Thủ thư (`STAFF`):** Xem Dashboard biểu đồ thống kê (`Chart.js`), duyệt/từ chối phiếu mượn, bàn giao tại quầy (tính hạn trả 14 ngày), xác nhận trả sách (tự động tính phạt **5.000đ/ngày trễ**), ghi nhận mất sách (bồi thường bằng đơn giá sách), quản lý kho sách (upload ảnh bìa), NXB và thể loại.
- **Quản trị viên (`ADMIN`):** Kế thừa toàn bộ quyền Thủ thư + quản lý tài khoản Độc giả (khóa/mở khóa, gỡ **Danh sách đen** khi vi phạm đạt 3 lần) + tạo và quản lý tài khoản Nhân viên.

---

## 4. Cấu trúc thư mục

```text
project-book_management/
├── backend/
│   ├── app/
│   │   ├── config/          # Cấu hình cổng, MongoDB URI, JWT & hằng số nghiệp vụ
│   │   ├── controllers/     # Tiếp nhận request và phản hồi JSON
│   │   ├── middlewares/     # auth.middleware.js, error.middleware.js, upload.middleware.js
│   │   ├── routes/          # Định tuyến RESTful API
│   │   ├── services/        # Tầng nghiệp vụ và truy vấn MongoDB Native
│   │   └── utils/           # mongodb.util.js, api-error.js, code-generator.js
│   ├── uploads/             # Lưu ảnh bìa sách tải lên
│   ├── app.js               # Khởi tạo Express app và gắn API routes
│   ├── server.js            # Kết nối MongoDB và chạy HTTP server
│   ├── seed.js              # Script nạp dữ liệu mẫu ban đầu
│   └── .env.example         # Mẫu biến môi trường
├── frontend/
│   ├── src/
│   │   ├── assets/          # CSS chủ đề thư viện tự nhiên
│   │   ├── components/      # BookCard.vue
│   │   ├── layouts/         # ReaderLayout.vue, AdminLayout.vue
│   │   ├── router/          # Vue Router 4 + Navigation Guards
│   │   ├── services/        # Axios client & các service gọi API
│   │   ├── stores/          # Pinia stores (auth.store.js, cart.store.js)
│   │   ├── utils/           # Định dạng ngày giờ, tiền VNĐ, trạng thái
│   │   └── views/           # Giao diện cổng Độc giả (reader/) & cổng Quản trị (admin/)
│   ├── vite.config.js
│   └── .env.example
├── .gitignore
└── README.md
```

---

## 5. Hướng dẫn cài đặt và chạy dự án

### Yêu cầu môi trường
- **Node.js** LTS (khuyến nghị v18 trở lên) và `npm`.
- **MongoDB Community Server** đang chạy tại `mongodb://127.0.0.1:27017`.

### Bước 1: Cài đặt và chạy Backend
```bash
cd backend
npm install
```
Tạo tệp `.env` từ `.env.example` (hoặc giữ mặc định cục bộ):
```env
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27017/quanlymuonsach
JWT_SECRET=chuoi_bi_mat_ct449_cua_ban
JWT_EXPIRES_IN=7d
```
Nạp dữ liệu mẫu và khởi động Backend:
```bash
npm run seed
npm run dev
```
Backend chạy tại: `http://localhost:3000` (kiểm tra nhanh tại `http://localhost:3000/api/health`).

### Bước 2: Cài đặt và chạy Frontend
Mở một Terminal mới:
```bash
cd frontend
npm install
npm run dev
```
Truy cập ứng dụng tại:
- **Cổng Độc giả:** `http://localhost:5173/`
- **Cổng Quản trị:** `http://localhost:5173/admin/login`

---

## 6. Tài khoản mẫu sau khi chạy `npm run seed`

| Vai trò | Mã | Số điện thoại | Mật khẩu | Cổng đăng nhập |
| :--- | :--- | :--- | :--- | :--- |
| Quản trị viên (`ADMIN`) | `NV-0001` | `0901000001` | `admin123` | `/admin/login` |
| Thủ thư (`STAFF`) | `NV-0002` | `0901000002` | `staff123` | `/admin/login` |
| Độc giả (`USER`) | `DG-00001` | `0912345678` | `123456` | `/login` |
| Độc giả (`USER`) | `DG-00002` | `0987654321` | `123456` | `/login` |

---

## 7. Danh sách nhóm RESTful API chính (`http://localhost:3000/api`)

| Nhóm | Endpoint tiêu biểu | Quyền |
| :--- | :--- | :--- |
| **Auth** | `POST /auth/register`, `POST /auth/login`, `POST /auth/staff/login`, `GET /auth/me`, `PUT /auth/profile`, `PATCH /auth/password` | Public / JWT |
| **Sách** | `GET /books`, `GET /books/:id`, `POST /books`, `PUT /books/:id`, `DELETE /books/:id` | Public (GET) / `STAFF` |
| **NXB & Thể loại** | `GET/POST/PUT/DELETE /publishers`, `/categories` | Public (GET) / `STAFF` |
| **Mượn – Trả** | `POST /borrows`, `GET /borrows/my`, `GET /borrows`, `PATCH /borrows/:id/{approve,reject,handover,return,lost,cancel,extend}` | `USER` / `STAFF` |
| **Đánh giá** | `GET /books/:maSach/reviews`, `POST /books/:maSach/reviews`, `DELETE /books/:maSach/reviews/:reviewId` | Public / `USER` / `STAFF` |
| **Người dùng** | `GET /users/readers`, `PATCH /users/readers/:id/{status,unblacklist}`, `GET/POST /users/staffs`, `PATCH /users/staffs/:id/status` | `ADMIN` |
| **Thông báo** | `GET /notifications`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read` | JWT |
| **Thống kê** | `GET /stats/overview` | `STAFF` / `ADMIN` |
