/**
 * Xác định đường dẫn điều hướng khi người dùng click vào một thông báo.
 * Ưu tiên trường LienKet lưu sẵn trên document (thông báo mới),
 * fallback suy luận theo tiêu đề và vai trò cho dữ liệu thông báo cũ.
 */
export function resolveNotificationLink(notification, role = "") {
    if (typeof notification?.LienKet === "string" && notification.LienKet.trim().startsWith("/")) {
        return notification.LienKet.trim();
    }

    const title = String(notification?.TieuDe || "").toLowerCase();
    const isStaff =
        notification?.LoaiNguoiNhan === "NHANVIEN" || role === "ADMIN" || role === "STAFF";

    if (isStaff) {
        if (title.includes("quá hạn")) {
            return "/admin/borrows?tab=QuaHan";
        }
        if (title.includes("độc giả") || title.includes("danh sách đen")) {
            return role === "ADMIN" ? "/admin/readers" : "/admin/borrows";
        }
        if (title.includes("yêu cầu mượn")) {
            return "/admin/borrows?tab=ChoDuyet";
        }
        return "/admin/borrows";
    }

    if (title.includes("được duyệt")) {
        return "/profile?tab=ChoNhan";
    }
    if (title.includes("bàn giao") || title.includes("gia hạn")) {
        return "/profile?tab=DangMuon";
    }
    if (title.includes("từ chối") || title.includes("trả sách") || title.includes("mất sách")) {
        return "/profile?tab=LichSu";
    }
    if (title.includes("chờ duyệt")) {
        return "/profile?tab=ChoDuyet";
    }
    return "/profile";
}
