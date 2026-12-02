<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { adminService } from "@/services/admin.service";
import { getErrorMessage } from "@/services/api";
import { getStatusLabel } from "@/utils/format";

const readers = ref([]);
const counts = ref({
    TatCa: 0,
    HoatDong: 0,
    BiKhoa: 0,
    DanhSachDen: 0,
});
const activeTab = ref("TatCa");
const search = ref("");
const initialLoading = ref(true);
const refetching = ref(false);
const errorMessage = ref("");
const actionMessage = ref("");

const modal = reactive({
    open: false,
    action: "", // "lock" | "unlock" | "unblacklist"
    reader: null,
    lyDo: "",
    submitting: false,
    error: "",
});

const tabs = computed(() => [
    { key: "TatCa", label: "Tất cả", count: counts.value.TatCa || 0 },
    { key: "HoatDong", label: "Hoạt động", count: counts.value.HoatDong || 0 },
    { key: "DanhSachDen", label: "Danh sách đen", count: counts.value.DanhSachDen || 0 },
    { key: "BiKhoa", label: "Bị khóa", count: counts.value.BiKhoa || 0 },
]);

async function fetchReaders() {
    if (initialLoading.value) {
        initialLoading.value = true;
    } else {
        refetching.value = true;
    }
    errorMessage.value = "";
    try {
        const params = {};
        if (activeTab.value !== "TatCa") params.trangThai = activeTab.value;
        if (search.value.trim()) params.search = search.value.trim();

        const data = await adminService.getReaders(params);
        readers.value = data.readers || [];
        counts.value = data.counts || counts.value;
    } catch (error) {
        errorMessage.value = getErrorMessage(error, "Không thể tải danh sách độc giả");
    } finally {
        initialLoading.value = false;
        refetching.value = false;
    }
}

function selectTab(key) {
    activeTab.value = key;
    fetchReaders();
}

function openModal(action, reader) {
    modal.open = true;
    modal.action = action;
    modal.reader = reader;
    modal.error = "";
    if (action === "lock") {
        modal.lyDo = "";
    } else if (action === "unlock") {
        modal.lyDo = "Mở khóa lại thẻ độc giả";
    } else {
        modal.lyDo = "Đã hoàn tất xử lý vi phạm và nộp phạt";
    }
}

function closeModal() {
    modal.open = false;
    modal.reader = null;
    modal.lyDo = "";
    modal.error = "";
}

async function handleSubmitAction() {
    if (!modal.reader) return;
    modal.error = "";

    if (modal.action === "lock" && !modal.lyDo.trim()) {
        modal.error = "Vui lòng nhập lý do khóa thẻ độc giả";
        return;
    }

    modal.submitting = true;
    actionMessage.value = "";
    try {
        const ma = modal.reader.MaDocGia;
        if (modal.action === "lock") {
            await adminService.updateReaderStatus(ma, {
                TrangThai: "BiKhoa",
                lyDo: modal.lyDo.trim(),
            });
            actionMessage.value = `Đã khóa thẻ độc giả ${ma}.`;
        } else if (modal.action === "unlock") {
            await adminService.updateReaderStatus(ma, {
                TrangThai: "HoatDong",
                lyDo: modal.lyDo.trim(),
            });
            actionMessage.value = `Đã mở khóa thẻ độc giả ${ma}.`;
        } else {
            await adminService.unblacklistReader(ma, {
                lyDo: modal.lyDo.trim(),
            });
            actionMessage.value = `Đã gỡ độc giả ${ma} khỏi danh sách đen và đặt lại số vi phạm về 0.`;
        }
        closeModal();
        await fetchReaders();
    } catch (error) {
        modal.error = getErrorMessage(error, "Không thể cập nhật trạng thái độc giả");
    } finally {
        modal.submitting = false;
    }
}

onMounted(fetchReaders);
</script>

<template>
    <div>
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
            <div>
                <h1 class="h4 fw-bold mb-1" style="color: var(--lib-primary)">Quản lý Độc giả</h1>
                <p class="text-secondary small mb-0">
                    Theo dõi thẻ thư viện, khóa/mở khóa tài khoản và xét gỡ độc giả khỏi danh sách đen.
                </p>
            </div>
            <button type="button" class="btn btn-sm btn-lib-outline" @click="fetchReaders">
                <i class="bi bi-arrow-clockwise me-1"></i>Làm mới
            </button>
        </div>

        <!-- Tabs + Tìm kiếm -->
        <div class="lib-card p-3 mb-3 d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div class="d-flex flex-wrap gap-2">
                <button
                    v-for="tab in tabs"
                    :key="tab.key"
                    type="button"
                    class="btn btn-sm"
                    :class="activeTab === tab.key ? 'btn-lib-primary' : 'btn-lib-outline'"
                    @click="selectTab(tab.key)"
                >
                    {{ tab.label }} ({{ tab.count }})
                </button>
            </div>

            <form class="d-flex gap-2" @submit.prevent="fetchReaders">
                <input
                    v-model="search"
                    type="search"
                    class="form-control form-control-sm"
                    placeholder="Tìm mã thẻ, họ tên, SĐT..."
                    style="min-width: 230px"
                />
                <button type="submit" class="btn btn-sm btn-lib-primary">Tìm</button>
            </form>
        </div>

        <div v-if="actionMessage" class="alert alert-success py-2 small mb-3">
            <i class="bi bi-check-circle-fill me-1"></i>{{ actionMessage }}
        </div>

        <div class="lib-card overflow-hidden">
            <div v-if="initialLoading" class="p-5 text-center text-secondary small">
                <div class="spinner-border spinner-border-sm me-2"></div>Đang tải danh sách độc giả...
            </div>

            <div v-else-if="errorMessage" class="p-4 text-center text-danger small">
                {{ errorMessage }}
            </div>

            <div
                v-else
                class="book-grid-wrap"
                :class="{ 'is-refetching': refetching }"
                style="min-height: 240px"
            >
                <div v-if="!readers.length" class="p-5 text-center text-secondary small">
                    Không có hồ sơ độc giả nào phù hợp.
                </div>

                <div v-else class="table-responsive">
                <table class="table lib-table">
                    <thead>
                        <tr>
                            <th>Mã thẻ</th>
                            <th>Họ tên &amp; Email</th>
                            <th>Số điện thoại &amp; Địa chỉ</th>
                            <th>Đang lưu thông</th>
                            <th>Vi phạm</th>
                            <th>Trạng thái</th>
                            <th class="text-end">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="reader in readers" :key="reader.MaDocGia">
                            <td><code>{{ reader.MaDocGia }}</code></td>
                            <td>
                                <div class="fw-semibold">{{ reader.HoTen }}</div>
                                <div class="small text-secondary">{{ reader.Email || "Chưa có email" }}</div>
                            </td>
                            <td class="small">
                                <div class="fw-medium">{{ reader.DienThoai }}</div>
                                <div class="text-secondary text-truncate" style="max-width: 220px" :title="reader.DiaChi">
                                    {{ reader.DiaChi || "—" }}
                                </div>
                            </td>
                            <td class="small">
                                <strong>{{ reader.SoPhieuDangLuuThong || 0 }}</strong> / 3 phiếu
                            </td>
                            <td class="small">
                                <span :class="(reader.SoLanViPham || 0) >= 3 ? 'text-danger fw-bold' : ''">
                                    {{ reader.SoLanViPham || 0 }} / 3
                                </span>
                            </td>
                            <td>
                                <span class="status-badge" :class="`status-${reader.TrangThai}`">
                                    {{ getStatusLabel(reader.TrangThai) }}
                                </span>
                            </td>
                            <td class="text-end text-nowrap">
                                <div class="d-inline-flex gap-1">
                                    <button
                                        v-if="reader.TrangThai === 'DanhSachDen'"
                                        type="button"
                                        class="btn btn-sm btn-lib-primary"
                                        @click="openModal('unblacklist', reader)"
                                    >
                                        Gỡ danh sách đen
                                    </button>
                                    <button
                                        v-if="reader.TrangThai === 'BiKhoa'"
                                        type="button"
                                        class="btn btn-sm btn-success"
                                        @click="openModal('unlock', reader)"
                                    >
                                        Mở khóa
                                    </button>
                                    <button
                                        v-if="reader.TrangThai !== 'BiKhoa'"
                                        type="button"
                                        class="btn btn-sm btn-outline-danger"
                                        @click="openModal('lock', reader)"
                                    >
                                        Khóa thẻ
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
                </div>
            </div>
        </div>

        <!-- Modal xử lý trạng thái độc giả -->
        <div
            v-if="modal.open"
            class="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
            style="background-color: rgba(15, 23, 42, 0.45); z-index: 1055"
            @click.self="closeModal"
        >
            <div class="lib-card p-4 w-100" style="max-width: 460px">
                <div class="d-flex align-items-center justify-content-between mb-3">
                    <h2 class="h5 fw-bold mb-0">
                        <template v-if="modal.action === 'lock'">Khóa thẻ độc giả</template>
                        <template v-else-if="modal.action === 'unlock'">Mở khóa thẻ độc giả</template>
                        <template v-else>Gỡ khỏi Danh sách đen</template>
                    </h2>
                    <button type="button" class="btn-close" @click="closeModal"></button>
                </div>

                <div class="lib-card-warm p-3 small mb-3">
                    <div>Độc giả: <strong>{{ modal.reader?.HoTen }}</strong> (<code>{{ modal.reader?.MaDocGia }}</code>)</div>
                    <div>Số lần vi phạm hiện tại: <strong>{{ modal.reader?.SoLanViPham || 0 }} / 3</strong></div>
                    <div v-if="modal.action === 'unblacklist'" class="text-success mt-1">
                        Sau khi gỡ, trạng thái thẻ sẽ trở về Hoạt động và số lần vi phạm được đặt lại về 0.
                    </div>
                </div>

                <div v-if="modal.error" class="alert alert-danger py-2 small">
                    {{ modal.error }}
                </div>

                <div class="mb-3">
                    <label class="form-label small fw-medium">
                        {{ modal.action === 'lock' ? 'Lý do khóa thẻ *' : 'Ghi chú quyết định' }}
                    </label>
                    <textarea
                        v-model="modal.lyDo"
                        rows="3"
                        class="form-control form-control-sm"
                        placeholder="Nhập nội dung gửi kèm thông báo cho độc giả..."
                    ></textarea>
                </div>

                <div class="d-flex justify-content-end gap-2">
                    <button type="button" class="btn btn-sm btn-lib-outline" @click="closeModal">
                        Hủy bỏ
                    </button>
                    <button
                        type="button"
                        class="btn btn-sm"
                        :class="modal.action === 'lock' ? 'btn-danger' : 'btn-lib-primary'"
                        :disabled="modal.submitting"
                        @click="handleSubmitAction"
                    >
                        <span v-if="modal.submitting" class="spinner-border spinner-border-sm me-1"></span>
                        Xác nhận
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>
