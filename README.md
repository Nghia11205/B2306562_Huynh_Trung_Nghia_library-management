# Hệ thống Quản lý Mượn Sách Thư Viện (CT449)

Ứng dụng web xây dựng theo kiến trúc **MEVN Stack (MongoDB – Express.js – Vue.js 3 – Node.js)** phục vụ đồ án học phần **CT449 — Phát triển ứng dụng Web** (Trường Công nghệ Thông tin & Truyền thông, Đại học Cần Thơ).

---

## 1. Công nghệ sử dụng

- **Backend (`/backend`):**
  - **Node.js & Express.js:** Xây dựng RESTful API chuẩn JSON theo kiến trúc phân lớp (`routes` → `controllers` → `services`).
  - **MongoDB Native Driver (`mongodb`):** Kết nối và truy vấn trực tiếp MongoDB không qua ODM, sử dụng transaction/atomic `findOneAndUpdate` để đảm bảo nhất quán tồn kho sách.
  - **Bảo mật & Tiện ích:** `bcryptjs` (băm mật khẩu), `jsonwebtoken` (JWT xác thực & phân quyền 3 vai trò), `multer` (upload ảnh bìa sách cục bộ tối đa 5MB), `cors`, `dotenv`.
- **Frontend (`/frontend`):**
  - **Vue 3 (`<script setup>`) + Vite 6:** Giao diện Single-Page Application (SPA), phân tách chunk lazy-loading theo từng cổng và route.
  - **Vue Router 4 & Pinia:** Navigation Guards kiểm tra phiên và vai trò (`USER` / `STAFF` / `ADMIN`), giữ trạng thái đăng nhập và giỏ mượn sách đồng bộ theo phiên người dùng.
  - **Axios & Giao diện:** Axios Interceptor tự động gắn Bearer Token và xử lý hết hạn `401`; Bootstrap 5, Bootstrap Icons, Google Font `Inter` và `chart.js` / `vue-chartjs`.
  - **Xử lý ảnh phía trình duyệt (`utils/image.js`):** Tự động cắt dải viền trắng thừa (với ảnh bìa vuông/ngang) và chuẩn hóa ảnh bìa tối đa ngang `640px` dạng JPEG bằng `<canvas>` trước khi upload.

---

## 2. Cơ sở dữ liệu MongoDB (`quanlymuonsach`)

Sử dụng **5 collection cốt lõi** theo lược đồ bài toán và **3 collection mở rộng**:

1. `docgia`: Hồ sơ độc giả, thông tin đăng nhập (`DienThoai`, `MatKhau`), trạng thái thẻ (`HoatDong`, `BiKhoa`, `DanhSachDen`) và `SoLanViPham`. Unique index: `MaDocGia`, `DienThoai`.
2. `nhanvien`: Tài khoản Thủ thư (`STAFF`) và Quản trị viên (`ADMIN`), đăng nhập bằng `SoDienThoai` & `Password`. Unique index: `MSNV`, `SoDienThoai`.
3. `nhaxuatban`: Danh mục nhà xuất bản (`MaNXB`, `TenNXB`, `DiaChi`). Unique index: `MaNXB`.
4. `sach`: Đầu sách, đơn giá bồi thường (`DonGia`), số quyển tồn kho (`SoQuyen`), lượt mượn (`LuotMuon`), đường dẫn ảnh bìa (`HinhAnh`) và cờ xóa mềm `DaXoa`. Unique index: `MaSach`; index phụ: `MaNXB`, `MaTheLoai`.
5. `theodoimuonsach`: Vòng đời phiếu mượn (`ChoDuyet` → `ChoNhan` → `DangMuon` → `DaTra` / `MatSach` / `TuChoi` / `DaHuy`), ngày đăng ký/mượn/hẹn trả/trả, `SoLanGiaHan`, `TienPhat` và ghi chú. Compound index: `(MaDocGia, TrangThai)`, `(MaSach, TrangThai)`.
6. `theloai` *(mở rộng)*: Danh mục thể loại sách (`MaTheLoai`, `TenTheLoai`, `MoTa`). Unique index: `MaTheLoai`.
7. `danhgia` *(mở rộng)*: Đánh giá 1–5 sao và nhận xét. Compound unique index `(MaSach, MaDocGia)` đảm bảo mỗi độc giả chỉ đánh giá 1 lần trên mỗi đầu sách.
8. `thongbao` *(mở rộng)*: Thông báo hệ thống kèm trường tùy chọn `LienKet` cho phép bấm trực tiếp từ chuông thông báo hoặc trang Thông báo để mở đúng trang/tab liên quan. Index: `(MaNguoiNhan, LoaiNguoiNhan, ThoiGian: -1)`.

---

## 3. Chức năng & Quy tắc nghiệp vụ chính

- **Khách vãng lai (Guest):**
  - Xem trang chủ giới thiệu thư viện, thống kê nhanh đầu sách, danh mục thể loại và sách nổi bật.
  - Mở trang **Tra cứu sách** (`/books`) để tìm kiếm theo từ khóa/mã sách/tác giả, lọc theo thể loại, NXB, tình trạng còn trong kho, sắp xếp nhiều tiêu chí và xem chi tiết cùng đánh giá độc giả.
- **Độc giả (`USER`):**
  - Đăng ký thẻ, đăng nhập, cập nhật hồ sơ cá nhân và đổi mật khẩu.
  - Thêm sách vào **Giỏ mượn** (tối đa **3 phiếu đang lưu thông** gồm `ChoDuyet`, `ChoNhan`, `DangMuon`; không mượn trùng đầu sách đang lưu thông).
  - Theo dõi trạng thái phiếu theo tab, hủy phiếu khi còn `ChoDuyet` hoặc `ChoNhan` (nếu đã `ChoNhan` thì tự động hoàn kho `+1`), **gia hạn tối đa 1 lần (+7 ngày)** khi đang mượn và chưa quá hạn.
  - Đánh giá sách sau khi đã từng nhận sách (`DangMuon`, `DaTra`, `MatSach`).
  - Xem chuông thông báo trên thanh điều hướng hoặc trang `/notifications`; click vào từng thông báo để tự đánh dấu đã đọc và mở thẳng tab phiếu mượn liên quan.
- **Thủ thư (`STAFF`):**
  - Xem **Dashboard thống kê** (`Chart.js`: biểu đồ lượt mượn theo tháng, tỷ trọng thể loại, Top 5 sách mượn nhiều, phân bố trạng thái phiếu).
  - Duyệt (`ChoDuyet` → `ChoNhan`, trừ kho nguyên tử `-1`) hoặc từ chối phiếu mượn kèm lý do.
  - Bàn giao sách tại quầy (`ChoNhan` → `DangMuon`, chốt hạn trả **14 ngày**, tăng `LuotMuon +1`).
  - Xác nhận trả sách (`DangMuon` → `DaTra`, cộng kho `+1`, tự động tính phạt **5.000đ/ngày trễ**) hoặc ghi nhận mất sách (`MatSach`, bồi thường 100% đơn giá sách). Độc giả vi phạm đủ **3 lần** tự động chuyển vào `DanhSachDen`.
  - Quản lý kho sách (thêm, sửa, xóa mềm khi không có phiếu lưu thông, tự chuẩn hóa ảnh bìa trước khi upload), quản lý Nhà xuất bản và Thể loại (bảo toàn tham chiếu khi xóa).
- **Quản trị viên (`ADMIN`):**
  - Kế thừa toàn bộ nghiệp vụ Thủ thư.
  - Quản lý tài khoản Độc giả (lọc trạng thái, khóa/mở khóa thẻ, gỡ khỏi `DanhSachDen` kèm đặt lại `SoLanViPham = 0`).
  - Tạo và quản lý tài khoản Nhân viên (`STAFF` / `ADMIN`), bảo vệ tài khoản `ADMIN` và chính mình khỏi thao tác tự khóa.

---

## 4. Cấu trúc thư mục

```text
project-book_management/
├── backend/
│   ├── app/
│   │   ├── config/
│   │   │   └── index.js                # Cấu hình cổng, MongoDB URI, JWT & hằng số nghiệp vụ
│   │   ├── controllers/                # Tiếp nhận HTTP request và trả JSON response
│   │   │   ├── auth.controller.js
│   │   │   ├── book.controller.js
│   │   │   ├── borrow.controller.js
│   │   │   ├── category.controller.js
│   │   │   ├── notification.controller.js
│   │   │   ├── publisher.controller.js
│   │   │   ├── review.controller.js
│   │   │   ├── stats.controller.js
│   │   │   └── user.controller.js
│   │   ├── middlewares/
│   │   │   ├── auth.middleware.js      # Xác thực JWT & kiểm tra vai trò / trạng thái khóa
│   │   │   ├── error.middleware.js     # Xử lý lỗi tập trung (ApiError, Multer, E11000)
│   │   │   └── upload.middleware.js    # Multer upload ảnh bìa cục bộ vào /uploads
│   │   ├── routes/                     # Định tuyến RESTful API (/api/*)
│   │   ├── services/                   # Tầng xử lý nghiệp vụ & truy vấn MongoDB Native
│   │   └── utils/
│   │       ├── api-error.js
│   │       ├── code-generator.js
│   │       └── mongodb.util.js
│   ├── uploads/                        # Thư mục lưu ảnh bìa upload từ cổng quản trị
│   ├── app.js                          # Khởi tạo Express app, CORS, static /uploads & routes
│   ├── server.js                       # Kết nối MongoDB, tạo index và lắng nghe cổng
│   ├── seed.js                         # Script nạp dữ liệu mẫu ban đầu
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── public/
│   │   └── covers/                     # Bộ 10 ảnh bìa chuẩn hóa (SACH-0001.jpg..SACH-0010.jpg)
│   ├── src/
│   │   ├── assets/
│   │   │   ├── library-hero.jpg        # Ảnh nền Hero trang chủ thư viện
│   │   │   └── main.css                # Biến màu, kiểu thẻ, bảng, typography & animation
│   │   ├── components/
│   │   │   └── BookCard.vue            # Card hiển thị đầu sách kèm fallback ảnh lỗi
│   │   ├── layouts/
│   │   │   ├── AdminLayout.vue         # Sidebar quản trị + chuông thông báo click điều hướng
│   │   │   └── ReaderLayout.vue        # Header, tìm kiếm nhanh, chuông thông báo & footer
│   │   ├── router/
│   │   │   └── index.js                # Vue Router 4 + Navigation Guards phân quyền
│   │   ├── services/                   # Axios client & wrapper gọi API theo module
│   │   ├── stores/                     # Pinia stores (auth.store.js, cart.store.js)
│   │   ├── utils/
│   │   │   ├── format.js               # Định dạng ngày giờ, tiền VNĐ, nhãn trạng thái, URL ảnh
│   │   │   ├── image.js                # Chuẩn hóa & cắt viền trắng ảnh bìa bằng Canvas
│   │   │   └── notification.js         # Suy luận/lấy trang đích khi click thông báo
│   │   ├── views/
│   │   │   ├── admin/                  # Dashboard, Quản lý Mượn-Trả, Sách, NXB/Thể loại, Độc giả, Nhân viên
│   │   │   └── reader/                 # Trang chủ, Tra cứu, Chi tiết sách, Giỏ mượn, Hồ sơ, Thông báo, Auth
│   │   ├── App.vue
│   │   └── main.js
│   ├── index.html
│   ├── vite.config.js                  # Proxy /api và /uploads sang Backend localhost:3000
│   ├── package.json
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
Tạo tệp `.env` từ `.env.example` (hoặc tùy chỉnh cấu hình cục bộ):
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
Backend chạy tại `http://localhost:3000` (kiểm tra trạng thái và số lượng bản ghi các collection tại `http://localhost:3000/api/health`).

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
| **NXB & Thể loại** | `GET/POST/PUT/DELETE /publishers`, `GET/POST/PUT/DELETE /categories` | Public (GET) / `STAFF` |
| **Mượn – Trả** | `POST /borrows`, `GET /borrows/my`, `GET /borrows`, `PATCH /borrows/:id/{approve,reject,handover,return,lost,cancel,extend}` | `USER` / `STAFF` |
| **Đánh giá** | `GET /books/:maSach/reviews`, `POST /books/:maSach/reviews`, `DELETE /books/:maSach/reviews/:reviewId` | Public / `USER` / `STAFF` |
| **Người dùng** | `GET /users/readers`, `PATCH /users/readers/:id/{status,unblacklist}`, `GET/POST /users/staffs`, `PATCH /users/staffs/:id/status` | `ADMIN` |
| **Thông báo** | `GET /notifications`, `PATCH /notifications/read-all`, `PATCH /notifications/:id/read` | JWT |
| **Thống kê** | `GET /stats/overview` | `STAFF` / `ADMIN` |
