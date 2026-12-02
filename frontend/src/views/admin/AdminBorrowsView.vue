<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import { borrowService } from "@/services/borrow.service";
import { getErrorMessage } from "@/services/api";
import { formatCurrency, formatDate, getStatusLabel } from "@/utils/format";

const route = useRoute();
const router = useRouter();
const VALID_TABS = ["TatCa", "QuaHan", "ChoDuyet", "ChoNhan", "DangMuon", "DaTra", "MatSach", "TuChoi", "DaHuy"];

const borrows = ref([]);
const statusCounts = ref({
    ChoDuyet: 0,
    ChoNhan: 0,
    DangMuon: 0,
    DaTra: 0,
    TuChoi: 0,
    DaHuy: 0,
    MatSach: 0,
});
const pagination = ref({ page: 1, limit: 12, total: 0, totalPages: 1 });

const activeTab = ref(VALID_TABS.includes(String(route.query.tab || "")) ? String(route.query.tab) : "TatCa"); // TatCa | QuaHan | ChoDuyet | ChoNhan | DangMuon | DaTra | MatSach | TuChoi | DaHuy
const search = ref("");
const page = ref(1);
const initialLoading = ref(true);
const refetching = ref(false);
const errorMessage = ref("");
const actionMessage = ref("");
const busyId = ref("");

// Modal xử lý Từ chối / Trả sách / Báo mất
const modal = reactive({
    open: false,
    type: "", // "reject" | "return" | "lost"
    borrow: null,
    ghiChu: "",
    submitting: false,
    error: "",
});

const totalCount = computed(() =>
    Object.values(statusCounts.value).reduce((sum, count) => sum + (count || 0), 0)
);

const tabs = computed(() => [
    { key: "TatCa", label: "Tất cả", count: totalCount.value },
    { key: "ChoDuyet", label: "Chờ duyệt", count: statusCounts.value.ChoDuyet || 0 },
    { key: "ChoNhan", label: "Chờ nhận", count: statusCounts.value.ChoNhan || 0 },
    { key: "DangMuon", label: "Đang mượn", count: statusCounts.value.DangMuon || 0 },
    { key: "QuaHan", label: "Quá hạn trả", count: null },
    { key: "DaTra", label: "Đã trả", count: statusCounts.value.DaTra || 0 },
    { key: "MatSach", label: "Mất sách", count: statusCounts.value.MatSach || 0 },
    { key: "TuChoi", label: "Từ chối", count: statusCounts.value.TuChoi || 0 },
    { key: "DaHuy", label: "Đã hủy", count: statusCounts.value.DaHuy || 0 },
]);

const rejectSuggestions = [
    "Sách đang được thu hồi để kiểm kê / bảo trì",
    "Kho tạm thời không đủ số lượng cho mượn",
    "Thẻ độc giả chưa đủ điều kiện mượn sách",
];

async function fetchBorrows() {
    if (!initialLoading.value) {
        refetching.value = true;
    }
    errorMessage.value = "";
    try {
        const params = { page: page.value, limit: 12 };
        if (search.value.trim()) params.search = search.value.trim();
        if (activeTab.value === "QuaHan") {
            params.overdueOnly = "true";
        } else if (activeTab.value !== "TatCa") {
            params.trangThai = activeTab.value;
        }

        const data = await borrowService.getAllBorrows(params);
        borrows.value = data.borrows || [];
        pagination.value = data.pagination || { page: 1, limit: 12, total: 0, totalPages: 1 };
        statusCounts.value = data.statusCounts || statusCounts.value;
    } catch (error) {
        errorMessage.value = getErrorMessage(error, "Không thể tải danh sách phiếu mượn");
    } finally {
        initialLoading.value = false;
        refetching.value = false;
    }
}

function selectTab(tabKey) {
    activeTab.value = tabKey;
    page.value = 1;
    router.replace({ path: "/admin/borrows", query: tabKey === "TatCa" ? {} : { tab: tabKey } });
    fetchBorrows();
}

watch(
    () => route.query.tab,
    (val) => {
        const next = VALID_TABS.includes(String(val || "")) ? String(val) : "TatCa";
        if (next !== activeTab.value) {
            activeTab.value = next;
            page.value = 1;
            fetchBorrows();
        }
    }
);

function handleSearch() {
    page.value = 1;
    fetchBorrows();
}

function goToPage(p) {
    if (p < 1 || p > pagination.value.totalPages) return;
    page.value = p;
    fetchBorrows();
}

async function handleApprove(borrow) {
    busyId.value = borrow._id;
    actionMessage.value = "";
    try {
        await borrowService.approveBorrow(borrow._id);
        actionMessage.value = `Đã duyệt giữ sách "${borrow.Sach?.TenSach || borrow.MaSach}" cho ${borrow.DocGia?.HoTen || borrow.MaDocGia}.`;
        await fetchBorrows();
    } catch (error) {
        alert(getErrorMessage(error, "Không thể duyệt phiếu mượn"));
    } finally {
        busyId.value = "";
    }
}

async function handleHandover(borrow) {
    busyId.value = borrow._id;
    actionMessage.value = "";
    try {
        await borrowService.handoverBorrow(borrow._id);
        actionMessage.value = `Đã xác nhận bàn giao sách "${borrow.Sach?.TenSach || borrow.MaSach}". Hạn trả 14 ngày bắt đầu từ hôm nay.`;
        await fetchBorrows();
    } catch (error) {
        alert(getErrorMessage(error, "Không thể xác nhận bàn giao sách"));
    } finally {
        busyId.value = "";
    }
}

function openActionModal(type, borrow) {
    modal.open = true;
    modal.type = type;
    modal.borrow = borrow;
    modal.error = "";
    if (type === "reject") {
        modal.ghiChu = "";
    } else if (type === "return") {
        modal.ghiChu =
            borrow.SoNgayTreDuKien > 0
                ? `Trả trễ ${borrow.SoNgayTreDuKien} ngày`
                : "Trả sách đầy đủ, nguyên vẹn";
    } else if (type === "lost") {
        modal.ghiChu = "Độc giả làm mất sách, lập biên bản bồi thường";
    }
}

function closeActionModal() {
    modal.open = false;
    modal.borrow = null;
    modal.ghiChu = "";
    modal.error = "";
}

async function submitActionModal() {
    if (!modal.borrow) return;
    modal.error = "";

    if (modal.type === "reject" && !modal.ghiChu.trim()) {
        modal.error = "Vui lòng nhập lý do từ chối yêu cầu mượn";
        return;
    }

    modal.submitting = true;
    actionMessage.value = "";
    try {
        const id = modal.borrow._id;
        const bookName = modal.borrow.Sach?.TenSach || modal.borrow.MaSach;

        if (modal.type === "reject") {
            await borrowService.rejectBorrow(id, modal.ghiChu.trim());
            actionMessage.value = `Đã từ chối phiếu mượn sách "${bookName}".`;
        } else if (modal.type === "return") {
            const res = await borrowService.returnBorrow(id, modal.ghiChu.trim());
            const fineMsg =
                res.tienPhat > 0
                    ? ` Trễ ${res.soNgayTre} ngày — Phí phạt: ${formatCurrency(res.tienPhat)}.`
                    : " Đúng hạn.";
            const blacklistMsg = res.daDuaVaoDanhSachDen
                ? " Độc giả đã đạt 3 lần vi phạm và được chuyển vào Danh sách đen."
                : "";
            actionMessage.value = `Đã xác nhận trả sách "${bookName}".${fineMsg}${blacklistMsg}`;
        } else if (modal.type === "lost") {
            const res = await borrowService.reportLostBorrow(id, modal.ghiChu.trim());
            const blacklistMsg = res.daDuaVaoDanhSachDen
                ? " Độc giả đã đạt 3 lần vi phạm và được chuyển vào Danh sách đen."
                : "";
            actionMessage.value = `Đã ghi nhận mất sách "${bookName}". Mức bồi thường: ${formatCurrency(res.tienBoiThuong)}.${blacklistMsg}`;
        }

        closeActionModal();
        await fetchBorrows();
    } catch (error) {
        modal.error = getErrorMessage(error, "Không thể xử lý phiếu mượn");
    } finally {
        modal.submitting = false;
    }
}

onMounted(fetchBorrows);
</script>

<template>
    <div>
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
            <div>
                <h1 class="h4 fw-bold mb-1" style="color: var(--lib-primary)">Quản lý Mượn – Trả sách</h1>
                <p class="text-secondary small mb-0">
                    Kiểm duyệt yêu cầu mượn, xác nhận bàn giao tại quầy, nhận trả sách và ghi nhận sự cố mất sách.
                </p>
            </div>
            <button type="button" class="btn btn-sm btn-lib-outline" @click="fetchBorrows">
                <i class="bi bi-arrow-clockwise me-1"></i>Làm mới
            </button>
        </div>

        <!-- Thanh Tab trạng thái & Tìm kiếm -->
        <div class="lib-card p-3 mb-3">
            <div class="d-flex flex-wrap gap-2 mb-3">
                <button
                    v-for="tab in tabs"
                    :key="tab.key"
                    type="button"
                    class="btn btn-sm"
                    :class="activeTab === tab.key ? 'btn-lib-primary' : 'btn-lib-outline'"
                    @click="selectTab(tab.key)"
                >
                    {{ tab.label }}
                    <span v-if="tab.count !== null" class="ms-1 opacity-75">({{ tab.count }})</span>
                </button>
            </div>

            <form class="row g-2 align-items-center" @submit.prevent="handleSearch">
                <div class="col-12 col-md-6 col-lg-5">
                    <div class="input-group input-group-sm">
                        <input
                            v-model="search"
                            type="search"
                            class="form-control"
                            placeholder="Tìm theo mã/tên độc giả, SĐT, mã/tên sách..."
                        />
                        <button type="submit" class="btn btn-lib-primary">
                            <i class="bi bi-search me-1"></i>Tìm
                        </button>
                    </div>
                </div>
                <div v-if="search" class="col-auto">
                    <button
                        type="button"
                        class="btn btn-sm btn-link text-decoration-none"
                        @click="search = ''; handleSearch()"
                    >
                        Xóa tìm kiếm
                    </button>
                </div>
            </form>
        </div>

        <div v-if="actionMessage" class="alert alert-success py-2 small mb-3">
            <i class="bi bi-check-circle-fill me-1"></i>{{ actionMessage }}
        </div>

        <!-- Bảng danh sách phiếu -->
        <div class="lib-card overflow-hidden">
            <div v-if="initialLoading" class="p-5 text-center text-secondary small">
                <div class="spinner-border spinner-border-sm me-2"></div>Đang tải danh sách phiếu mượn...
            </div>

            <div v-else-if="errorMessage" class="p-4 text-center text-danger small">
                {{ errorMessage }}
            </div>

            <div
                v-else
                class="book-grid-wrap"
                :class="{ 'is-refetching': refetching }"
                style="min-height: 260px"
            >
                <div v-if="!borrows.length" class="p-5 text-center text-secondary small">
                    <i class="bi bi-inbox fs-2 d-block mb-2"></i>
                    Không có phiếu mượn nào phù hợp với điều kiện lọc hiện tại.
                </div>

                <div v-else class="table-responsive">
                <table class="table lib-table">
                    <thead>
                        <tr>
                            <th>Độc giả</th>
                            <th>Đầu sách</th>
                            <th>Mốc thời gian</th>
                            <th>Trạng thái</th>
                            <th>Phạt &amp; Ghi chú</th>
                            <th class="text-end">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="item in borrows" :key="item._id">
                            <td>
                                <div class="fw-semibold">{{ item.DocGia?.HoTen || item.MaDocGia }}</div>
                                <div class="small text-secondary">
                                    <code>{{ item.MaDocGia }}</code> • {{ item.DocGia?.DienThoai }}
                                </div>
                                <div class="small text-secondary">
                                    Vi phạm: {{ item.DocGia?.SoLanViPham || 0 }}/3
                                    <span
                                        v-if="item.DocGia && item.DocGia.TrangThai !== 'HoatDong'"
                                        class="status-badge ms-1"
                                        :class="`status-${item.DocGia.TrangThai}`"
                                    >
                                        {{ getStatusLabel(item.DocGia.TrangThai) }}
                                    </span>
                                </div>
                            </td>

                            <td>
                                <div class="fw-semibold">{{ item.Sach?.TenSach || item.MaSach }}</div>
                                <div class="small text-secondary">
                                    <code>{{ item.MaSach }}</code> • Kho còn:
                                    <strong>{{ item.Sach?.SoQuyen ?? "—" }}</strong>
                                </div>
                            </td>

                            <td class="small">
                                <div>ĐK: {{ formatDate(item.NgayDangKy) }}</div>
                                <div v-if="item.NgayMuon">Nhận: {{ formatDate(item.NgayMuon) }}</div>
                                <div
                                    v-if="item.NgayHenTra"
                                    :class="item.SoNgayTreDuKien > 0 ? 'text-danger fw-semibold' : ''"
                                >
                                    Hạn: {{ formatDate(item.NgayHenTra) }}
                                    <span v-if="item.SoNgayTreDuKien > 0">(Trễ {{ item.SoNgayTreDuKien }} ngày)</span>
                                </div>
                                <div v-if="item.NgayTra">Trả: {{ formatDate(item.NgayTra) }}</div>
                            </td>

                            <td>
                                <span class="status-badge" :class="`status-${item.TrangThai}`">
                                    {{ getStatusLabel(item.TrangThai) }}
                                </span>
                                <div v-if="item.MSNV" class="small text-secondary mt-1">
                                    NV: {{ item.MSNV }}
                                </div>
                            </td>

                            <td class="small" style="max-width: 220px">
                                <div v-if="item.TienPhat > 0" class="text-danger fw-semibold">
                                    Phạt: {{ formatCurrency(item.TienPhat) }}
                                </div>
                                <div v-else-if="item.TienPhatDuKien > 0" class="text-danger fw-semibold">
                                    Tạm tính: {{ formatCurrency(item.TienPhatDuKien) }}
                                </div>
                                <div v-if="item.GhiChu" class="text-secondary text-truncate" :title="item.GhiChu">
                                    {{ item.GhiChu }}
                                </div>
                                <span v-if="!item.TienPhat && !item.TienPhatDuKien && !item.GhiChu" class="text-secondary">
                                    —
                                </span>
                            </td>

                            <td class="text-end text-nowrap">
                                <div v-if="item.TrangThai === 'ChoDuyet'" class="d-inline-flex gap-1">
                                    <button
                                        type="button"
                                        class="btn btn-sm btn-lib-primary"
                                        :disabled="busyId === item._id"
                                        @click="handleApprove(item)"
                                    >
                                        Duyệt
                                    </button>
                                    <button
                                        type="button"
                                        class="btn btn-sm btn-outline-danger"
                                        :disabled="busyId === item._id"
                                        @click="openActionModal('reject', item)"
                                    >
                                        Từ chối
                                    </button>
                                </div>

                                <button
                                    v-else-if="item.TrangThai === 'ChoNhan'"
                                    type="button"
                                    class="btn btn-sm btn-lib-accent"
                                    :disabled="busyId === item._id"
                                    @click="handleHandover(item)"
                                >
                                    Đã giao sách
                                </button>

                                <div v-else-if="item.TrangThai === 'DangMuon'" class="d-inline-flex gap-1">
                                    <button
                                        type="button"
                                        class="btn btn-sm btn-success"
                                        :disabled="busyId === item._id"
                                        @click="openActionModal('return', item)"
                                    >
                                        Đã trả
                                    </button>
                                    <button
                                        type="button"
                                        class="btn btn-sm btn-outline-danger"
                                        :disabled="busyId === item._id"
                                        @click="openActionModal('lost', item)"
                                    >
                                        Báo mất
                                    </button>
                                </div>

                                <span v-else class="small text-secondary">Đã hoàn tất</span>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <!-- Phân trang -->
            <div
                v-if="pagination.totalPages > 1"
                class="p-3 border-top d-flex flex-wrap align-items-center justify-content-between gap-2 small"
            >
                <span class="text-secondary">
                    Trang {{ pagination.page }} / {{ pagination.totalPages }} (Tổng {{ pagination.total }} phiếu)
                </span>
                <div class="d-flex gap-1">
                    <button
                        type="button"
                        class="btn btn-sm btn-lib-outline"
                        :disabled="pagination.page <= 1"
                        @click="goToPage(pagination.page - 1)"
                    >
                        Trước
                    </button>
                    <button
                        type="button"
                        class="btn btn-sm btn-lib-outline"
                        :disabled="pagination.page >= pagination.totalPages"
                        @click="goToPage(pagination.page + 1)"
                    >
                        Sau
                    </button>
                </div>
            </div>
            </div>
        </div>

        <!-- Modal xác nhận Từ chối / Trả sách / Báo mất -->
        <div
            v-if="modal.open"
            class="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
            style="background-color: rgba(15, 23, 42, 0.45); z-index: 1055"
            @click.self="closeActionModal"
        >
            <div class="lib-card p-4 w-100" style="max-width: 480px">
                <div class="d-flex align-items-center justify-content-between mb-3">
                    <h2 class="h5 fw-bold mb-0">
                        <template v-if="modal.type === 'reject'">Từ chối yêu cầu mượn</template>
                        <template v-else-if="modal.type === 'return'">Xác nhận trả sách</template>
                        <template v-else>Ghi nhận mất sách &amp; Bồi thường</template>
                    </h2>
                    <button type="button" class="btn-close" @click="closeActionModal"></button>
                </div>

                <div class="lib-card-warm p-3 small mb-3">
                    <div>Độc giả: <strong>{{ modal.borrow?.DocGia?.HoTen }}</strong> ({{ modal.borrow?.MaDocGia }})</div>
                    <div>Sách: <strong>{{ modal.borrow?.Sach?.TenSach }}</strong> ({{ modal.borrow?.MaSach }})</div>
                    <div v-if="modal.type === 'return' && modal.borrow?.SoNgayTreDuKien > 0" class="text-danger fw-semibold mt-1">
                        Quá hạn {{ modal.borrow.SoNgayTreDuKien }} ngày — Phí phạt:
                        {{ formatCurrency(modal.borrow.TienPhatDuKien) }} (và tăng +1 lần vi phạm).
                    </div>
                    <div v-if="modal.type === 'lost'" class="text-danger fw-semibold mt-1">
                        Mức bồi thường theo đơn giá: {{ formatCurrency(modal.borrow?.Sach?.DonGia) }}
                        (không cộng hoàn kho, tăng +1 lần vi phạm).
                    </div>
                </div>

                <div v-if="modal.error" class="alert alert-danger py-2 small">
                    {{ modal.error }}
                </div>

                <div v-if="modal.type === 'reject'" class="mb-2 d-flex flex-wrap gap-1">
                    <button
                        v-for="reason in rejectSuggestions"
                        :key="reason"
                        type="button"
                        class="btn btn-sm btn-light border"
                        style="font-size: 0.75rem"
                        @click="modal.ghiChu = reason"
                    >
                        {{ reason }}
                    </button>
                </div>

                <div class="mb-3">
                    <label class="form-label small fw-medium">
                        {{ modal.type === 'reject' ? 'Lý do từ chối *' : 'Ghi chú xử lý' }}
                    </label>
                    <textarea
                        v-model="modal.ghiChu"
                        rows="3"
                        class="form-control form-control-sm"
                        placeholder="Nhập nội dung ghi chú..."
                    ></textarea>
                </div>

                <div class="d-flex justify-content-end gap-2">
                    <button type="button" class="btn btn-sm btn-lib-outline" @click="closeActionModal">
                        Hủy bỏ
                    </button>
                    <button
                        type="button"
                        class="btn btn-sm"
                        :class="modal.type === 'return' ? 'btn-success' : 'btn-danger'"
                        :disabled="modal.submitting"
                        @click="submitActionModal"
                    >
                        <span v-if="modal.submitting" class="spinner-border spinner-border-sm me-1"></span>
                        Xác nhận
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>
