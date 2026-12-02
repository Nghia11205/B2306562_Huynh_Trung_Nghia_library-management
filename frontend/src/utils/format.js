export function formatDate(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleDateString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    });
}

export function formatDateTime(value) {
    if (!value) return "—";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "—";
    return date.toLocaleString("vi-VN", {
        hour: "2-digit",
        minute: "2-digit",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
    });
}

export function formatCurrency(amount) {
    const num = Number(amount || 0);
    return `${num.toLocaleString("vi-VN")}đ`;
}

const STATUS_LABELS = {
    ChoDuyet: "Chờ duyệt",
    ChoNhan: "Chờ nhận sách",
    DangMuon: "Đang mượn",
    DaTra: "Đã trả",
    TuChoi: "Từ chối",
    DaHuy: "Đã hủy",
    MatSach: "Mất sách",
    HoatDong: "Hoạt động",
    BiKhoa: "Bị khóa",
    DanhSachDen: "Danh sách đen",
};

export function getStatusLabel(status) {
    return STATUS_LABELS[status] || status || "—";
}

export function resolveImageUrl(path) {
    if (!path) return "";
    if (path.startsWith("http://") || path.startsWith("https://")) return path;
    return path.startsWith("/") ? path : `/${path}`;
}
