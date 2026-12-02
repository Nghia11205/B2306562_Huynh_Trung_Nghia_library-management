<script setup>
import { onMounted, reactive, ref } from "vue";
import { useAuthStore } from "@/stores/auth.store";
import { adminService } from "@/services/admin.service";
import { getErrorMessage } from "@/services/api";
import { formatDate, getStatusLabel } from "@/utils/format";

const authStore = useAuthStore();

const staffs = ref([]);
const filters = reactive({
    search: "",
    chucVu: "",
    trangThai: "",
});
const initialLoading = ref(true);
const refetching = ref(false);
const errorMessage = ref("");
const actionMessage = ref("");
const actionError = ref("");

const modal = reactive({
    open: false,
    submitting: false,
    error: "",
});

const form = reactive({
    HoTenNV: "",
    SoDienThoai: "",
    Password: "",
    ChucVu: "STAFF",
    DiaChi: "",
});

async function fetchStaffs() {
    if (!initialLoading.value) {
        refetching.value = true;
    }
    errorMessage.value = "";
    try {
        const params = {};
        if (filters.search.trim()) params.search = filters.search.trim();
        if (filters.chucVu) params.chucVu = filters.chucVu;
        if (filters.trangThai) params.trangThai = filters.trangThai;

        const data = await adminService.getStaffs(params);
        staffs.value = data.staffs || [];
    } catch (error) {
        errorMessage.value = getErrorMessage(error, "Không thể tải danh sách nhân viên");
    } finally {
        initialLoading.value = false;
        refetching.value = false;
    }
}

function openCreateModal() {
    modal.open = true;
    modal.error = "";
    form.HoTenNV = "";
    form.SoDienThoai = "";
    form.Password = "";
    form.ChucVu = "STAFF";
    form.DiaChi = "";
}

function closeModal() {
    modal.open = false;
    modal.error = "";
}

async function handleCreateStaff() {
    modal.error = "";
    actionMessage.value = "";
    actionError.value = "";

    if (!form.HoTenNV.trim() || !form.SoDienThoai.trim() || !form.Password) {
        modal.error = "Vui lòng nhập đầy đủ họ tên, số điện thoại và mật khẩu";
        return;
    }

    modal.submitting = true;
    try {
        const res = await adminService.createStaff({
            HoTenNV: form.HoTenNV.trim(),
            SoDienThoai: form.SoDienThoai.trim(),
            Password: form.Password,
            ChucVu: form.ChucVu,
            DiaChi: form.DiaChi.trim(),
        });
        actionMessage.value = `Đã tạo tài khoản nhân viên ${res.staff?.MSNV || ""}.`;
        closeModal();
        await fetchStaffs();
    } catch (error) {
        modal.error = getErrorMessage(error, "Không thể tạo tài khoản nhân viên");
    } finally {
        modal.submitting = false;
    }
}

async function handleToggleStatus(staff) {
    actionMessage.value = "";
    actionError.value = "";
    const nextStatus = staff.TrangThai === "BiKhoa" ? "HoatDong" : "BiKhoa";
    const verb = nextStatus === "BiKhoa" ? "khóa" : "mở khóa";

    if (!window.confirm(`Bạn muốn ${verb} tài khoản ${staff.HoTenNV} (${staff.MSNV})?`)) {
        return;
    }

    try {
        await adminService.updateStaffStatus(staff.MSNV, { TrangThai: nextStatus });
        actionMessage.value = `Đã ${verb} tài khoản nhân viên ${staff.MSNV}.`;
        await fetchStaffs();
    } catch (error) {
        actionError.value = getErrorMessage(error, "Không thể cập nhật trạng thái nhân viên");
    }
}

onMounted(fetchStaffs);
</script>

<template>
    <div>
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
            <div>
                <h1 class="h4 fw-bold mb-1" style="color: var(--lib-primary)">Quản lý Nhân viên</h1>
                <p class="text-secondary small mb-0">
                    Tạo mới tài khoản Thủ thư / Quản trị viên và quản lý trạng thái hoạt động.
                </p>
            </div>
            <div class="d-flex gap-2">
                <button type="button" class="btn btn-sm btn-lib-outline" @click="fetchStaffs">
                    <i class="bi bi-arrow-clockwise me-1"></i>Làm mới
                </button>
                <button type="button" class="btn btn-sm btn-lib-primary" @click="openCreateModal">
                    <i class="bi bi-person-plus me-1"></i>Tạo tài khoản nhân viên
                </button>
            </div>
        </div>

        <!-- Bộ lọc -->
        <div class="lib-card p-3 mb-3">
            <form class="row g-2 align-items-center" @submit.prevent="fetchStaffs">
                <div class="col-12 col-md-5">
                    <input
                        v-model="filters.search"
                        type="search"
                        class="form-control form-control-sm"
                        placeholder="Tìm theo MSNV, họ tên, số điện thoại..."
                    />
                </div>
                <div class="col-6 col-md-3">
                    <select v-model="filters.chucVu" class="form-select form-select-sm" @change="fetchStaffs">
                        <option value="">Tất cả chức vụ</option>
                        <option value="STAFF">Thủ thư (STAFF)</option>
                        <option value="ADMIN">Quản trị viên (ADMIN)</option>
                    </select>
                </div>
                <div class="col-6 col-md-3">
                    <select v-model="filters.trangThai" class="form-select form-select-sm" @change="fetchStaffs">
                        <option value="">Tất cả trạng thái</option>
                        <option value="HoatDong">Hoạt động</option>
                        <option value="BiKhoa">Bị khóa</option>
                    </select>
                </div>
                <div class="col-12 col-md-1 d-grid">
                    <button type="submit" class="btn btn-sm btn-lib-primary">Tìm</button>
                </div>
            </form>
        </div>

        <div v-if="actionMessage" class="alert alert-success py-2 small mb-3">
            <i class="bi bi-check-circle-fill me-1"></i>{{ actionMessage }}
        </div>
        <div v-if="actionError" class="alert alert-danger py-2 small mb-3">
            <i class="bi bi-exclamation-triangle-fill me-1"></i>{{ actionError }}
        </div>

        <div class="lib-card overflow-hidden">
            <div v-if="initialLoading" class="p-5 text-center text-secondary small">
                <div class="spinner-border spinner-border-sm me-2"></div>Đang tải danh sách nhân viên...
            </div>

            <div v-else-if="errorMessage" class="p-4 text-center text-danger small">
                {{ errorMessage }}
            </div>

            <div
                v-else
                class="book-grid-wrap"
                :class="{ 'is-refetching': refetching }"
                style="min-height: 220px"
            >
                <div v-if="!staffs.length" class="p-5 text-center text-secondary small">
                    Không có tài khoản nhân viên nào phù hợp.
                </div>

                <div v-else class="table-responsive">
                <table class="table lib-table">
                    <thead>
                        <tr>
                            <th>MSNV</th>
                            <th>Họ tên nhân viên</th>
                            <th>Số điện thoại</th>
                            <th>Chức vụ</th>
                            <th>Địa chỉ &amp; Ngày tạo</th>
                            <th>Trạng thái</th>
                            <th class="text-end">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="staff in staffs" :key="staff.MSNV">
                            <td><code>{{ staff.MSNV }}</code></td>
                            <td>
                                <span class="fw-semibold">{{ staff.HoTenNV }}</span>
                                <span
                                    v-if="staff.MSNV === authStore.user?.MSNV"
                                    class="badge bg-light text-secondary border ms-1"
                                >
                                    Bạn
                                </span>
                            </td>
                            <td class="small">{{ staff.SoDienThoai }}</td>
                            <td>
                                <span
                                    class="badge"
                                    :class="staff.ChucVu === 'ADMIN' ? 'bg-dark' : 'bg-info text-dark'"
                                >
                                    {{ staff.ChucVu === "ADMIN" ? "Quản trị viên" : "Thủ thư" }}
                                </span>
                            </td>
                            <td class="small text-secondary">
                                <div>{{ staff.DiaChi || "—" }}</div>
                                <div>Tạo: {{ formatDate(staff.CreatedAt) }}</div>
                            </td>
                            <td>
                                <span class="status-badge" :class="`status-${staff.TrangThai}`">
                                    {{ getStatusLabel(staff.TrangThai) }}
                                </span>
                            </td>
                            <td class="text-end text-nowrap">
                                <span
                                    v-if="staff.ChucVu === 'ADMIN' || staff.MSNV === authStore.user?.MSNV"
                                    class="small text-secondary"
                                >
                                    Được bảo vệ
                                </span>
                                <button
                                    v-else
                                    type="button"
                                    class="btn btn-sm"
                                    :class="staff.TrangThai === 'BiKhoa' ? 'btn-success' : 'btn-outline-danger'"
                                    @click="handleToggleStatus(staff)"
                                >
                                    {{ staff.TrangThai === "BiKhoa" ? "Mở khóa" : "Khóa" }}
                                </button>
                            </td>
                        </tr>
                    </tbody>
                </table>
                </div>
            </div>
        </div>

        <!-- Modal Tạo tài khoản nhân viên -->
        <div
            v-if="modal.open"
            class="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
            style="background-color: rgba(15, 23, 42, 0.45); z-index: 1055"
            @click.self="closeModal"
        >
            <div class="lib-card p-4 w-100" style="max-width: 480px">
                <div class="d-flex align-items-center justify-content-between mb-3">
                    <h2 class="h5 fw-bold mb-0">Tạo tài khoản nhân viên</h2>
                    <button type="button" class="btn-close" @click="closeModal"></button>
                </div>

                <div v-if="modal.error" class="alert alert-danger py-2 small">
                    {{ modal.error }}
                </div>

                <form @submit.prevent="handleCreateStaff" class="d-flex flex-column gap-3">
                    <div>
                        <label class="form-label small fw-medium">Họ và tên nhân viên <span class="text-danger">*</span></label>
                        <input v-model="form.HoTenNV" type="text" class="form-control form-control-sm" required />
                    </div>

                    <div class="row g-2">
                        <div class="col-6">
                            <label class="form-label small fw-medium">Số điện thoại <span class="text-danger">*</span></label>
                            <input v-model="form.SoDienThoai" type="tel" class="form-control form-control-sm" required />
                        </div>
                        <div class="col-6">
                            <label class="form-label small fw-medium">Chức vụ</label>
                            <select v-model="form.ChucVu" class="form-select form-select-sm">
                                <option value="STAFF">Thủ thư (STAFF)</option>
                                <option value="ADMIN">Quản trị viên (ADMIN)</option>
                            </select>
                        </div>
                    </div>

                    <div>
                        <label class="form-label small fw-medium">Mật khẩu khởi tạo <span class="text-danger">*</span></label>
                        <input
                            v-model="form.Password"
                            type="password"
                            class="form-control form-control-sm"
                            placeholder="Tối thiểu 6 ký tự"
                            required
                        />
                    </div>

                    <div>
                        <label class="form-label small fw-medium">Địa chỉ</label>
                        <input v-model="form.DiaChi" type="text" class="form-control form-control-sm" />
                    </div>

                    <div class="d-flex justify-content-end gap-2 pt-2 border-top">
                        <button type="button" class="btn btn-sm btn-lib-outline" @click="closeModal">
                            Hủy bỏ
                        </button>
                        <button type="submit" class="btn btn-sm btn-lib-primary" :disabled="modal.submitting">
                            <span v-if="modal.submitting" class="spinner-border spinner-border-sm me-1"></span>
                            Tạo tài khoản
                        </button>
                    </div>
                </form>
            </div>
        </div>
    </div>
</template>
