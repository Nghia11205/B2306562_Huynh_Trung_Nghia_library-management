<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth.store";
import { authService } from "@/services/auth.service";
import { borrowService } from "@/services/borrow.service";
import { getErrorMessage } from "@/services/api";
import { formatCurrency, formatDate, getStatusLabel } from "@/utils/format";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const VALID_TABS = ["TatCa", "ChoDuyet", "ChoNhan", "DangMuon", "LichSu"];

const borrows = ref([]);
const counts = ref({
    TatCa: 0,
    ChoDuyet: 0,
    ChoNhan: 0,
    DangMuon: 0,
    DaTra: 0,
    TuChoi: 0,
    DaHuy: 0,
    MatSach: 0,
});
const activeTab = ref(VALID_TABS.includes(String(route.query.tab || "")) ? String(route.query.tab) : "TatCa");

function selectTab(tabKey) {
    activeTab.value = tabKey;
    router.replace({ path: "/profile", query: tabKey === "TatCa" ? {} : { tab: tabKey } });
}

watch(
    () => route.query.tab,
    (val) => {
        const next = String(val || "");
        activeTab.value = VALID_TABS.includes(next) ? next : "TatCa";
    }
);
const loadingBorrows = ref(true);
const borrowError = ref("");
const actionMessage = ref("");
const busyBorrowId = ref("");

// Chỉnh sửa hồ sơ & Đổi mật khẩu
const panelMode = ref("view"); // "view" | "edit" | "password"
const profileMessage = ref("");
const profileError = ref("");
const savingProfile = ref(false);

const profileForm = reactive({
    HoLot: "",
    Ten: "",
    DienThoai: "",
    Email: "",
    NgaySinh: "",
    Phai: "Nam",
    DiaChi: "",
});

const passwordForm = reactive({
    matKhauCu: "",
    matKhauMoi: "",
    xacNhanMatKhauMoi: "",
});

const historyCount = computed(
    () =>
        (counts.value.DaTra || 0) +
        (counts.value.TuChoi || 0) +
        (counts.value.DaHuy || 0) +
        (counts.value.MatSach || 0)
);

const filteredBorrows = computed(() => {
    if (activeTab.value === "TatCa") return borrows.value;
    if (activeTab.value === "LichSu") {
        return borrows.value.filter((b) =>
            ["DaTra", "TuChoi", "DaHuy", "MatSach"].includes(b.TrangThai)
        );
    }
    return borrows.value.filter((b) => b.TrangThai === activeTab.value);
});

function syncProfileForm() {
    const u = authStore.user || {};
    profileForm.HoLot = u.HoLot || "";
    profileForm.Ten = u.Ten || "";
    profileForm.DienThoai = u.DienThoai || "";
    profileForm.Email = u.Email || "";
    profileForm.Phai = u.Phai || "Khác";
    profileForm.DiaChi = u.DiaChi || "";
    profileForm.NgaySinh = u.NgaySinh ? String(u.NgaySinh).slice(0, 10) : "";
}

async function loadData() {
    loadingBorrows.value = true;
    borrowError.value = "";
    try {
        await authStore.fetchMe();
        syncProfileForm();
        const data = await borrowService.getMyBorrows();
        borrows.value = data.borrows || [];
        counts.value = data.counts || counts.value;
    } catch (error) {
        borrowError.value = getErrorMessage(error, "Không thể tải dữ liệu mượn trả");
    } finally {
        loadingBorrows.value = false;
    }
}

function canExtend(borrow) {
    if (borrow.TrangThai !== "DangMuon") return false;
    if ((borrow.SoLanGiaHan || 0) >= 1) return false;
    if (authStore.user?.TrangThai !== "HoatDong") return false;
    if (!borrow.NgayHenTra) return false;
    return Date.now() <= new Date(borrow.NgayHenTra).getTime();
}

async function handleCancelBorrow(borrow) {
    if (!window.confirm(`Bạn muốn hủy phiếu mượn sách "${borrow.Sach?.TenSach || borrow.MaSach}"?`)) {
        return;
    }
    busyBorrowId.value = borrow._id;
    actionMessage.value = "";
    try {
        await borrowService.cancelBorrow(borrow._id);
        actionMessage.value = "Đã hủy phiếu mượn sách.";
        await loadData();
    } catch (error) {
        alert(getErrorMessage(error, "Không thể hủy phiếu mượn"));
    } finally {
        busyBorrowId.value = "";
    }
}

async function handleExtendBorrow(borrow) {
    busyBorrowId.value = borrow._id;
    actionMessage.value = "";
    try {
        await borrowService.extendBorrow(borrow._id);
        actionMessage.value = `Đã gia hạn sách "${borrow.Sach?.TenSach || borrow.MaSach}" thêm 7 ngày.`;
        await loadData();
    } catch (error) {
        alert(getErrorMessage(error, "Không thể gia hạn phiếu mượn"));
    } finally {
        busyBorrowId.value = "";
    }
}

async function handleSaveProfile() {
    profileMessage.value = "";
    profileError.value = "";
    savingProfile.value = true;
    try {
        await authStore.updateProfile({
            HoLot: profileForm.HoLot.trim(),
            Ten: profileForm.Ten.trim(),
            DienThoai: profileForm.DienThoai.trim(),
            Email: profileForm.Email.trim(),
            NgaySinh: profileForm.NgaySinh || null,
            Phai: profileForm.Phai,
            DiaChi: profileForm.DiaChi.trim(),
        });
        profileMessage.value = "Cập nhật thông tin cá nhân thành công.";
        panelMode.value = "view";
    } catch (error) {
        profileError.value = getErrorMessage(error, "Không thể cập nhật hồ sơ");
    } finally {
        savingProfile.value = false;
    }
}

async function handleChangePassword() {
    profileMessage.value = "";
    profileError.value = "";

    if (passwordForm.matKhauMoi.length < 6) {
        profileError.value = "Mật khẩu mới phải có ít nhất 6 ký tự";
        return;
    }
    if (passwordForm.matKhauMoi !== passwordForm.xacNhanMatKhauMoi) {
        profileError.value = "Mật khẩu xác nhận không trùng khớp";
        return;
    }

    savingProfile.value = true;
    try {
        await authService.changePassword({
            matKhauCu: passwordForm.matKhauCu,
            matKhauMoi: passwordForm.matKhauMoi,
        });
        passwordForm.matKhauCu = "";
        passwordForm.matKhauMoi = "";
        passwordForm.xacNhanMatKhauMoi = "";
        profileMessage.value = "Đổi mật khẩu thành công.";
        panelMode.value = "view";
    } catch (error) {
        profileError.value = getErrorMessage(error, "Không thể đổi mật khẩu");
    } finally {
        savingProfile.value = false;
    }
}

onMounted(loadData);
</script>

<template>
    <div class="container">
        <div class="mb-4 pb-3 border-bottom">
            <h1 class="h4 fw-bold mb-1" style="color: var(--lib-primary)">
                Hồ sơ Độc giả &amp; Lịch sử mượn trả
            </h1>
            <p class="text-secondary small mb-0">
                Theo dõi tình trạng thẻ thư viện, cập nhật thông tin và quản lý các phiếu mượn sách.
            </p>
        </div>

        <div class="row g-4">
            <!-- Cột trái: Thông tin thẻ độc giả -->
            <div class="col-12 col-lg-4">
                <div class="lib-card p-3 p-md-4">
                    <div class="d-flex align-items-center justify-content-between gap-2 mb-3">
                        <div>
                            <div class="fw-bold fs-5">{{ authStore.displayName }}</div>
                            <div class="small text-secondary">Mã thẻ: {{ authStore.user?.MaDocGia }}</div>
                        </div>
                        <span class="status-badge" :class="`status-${authStore.user?.TrangThai || 'HoatDong'}`">
                            {{ getStatusLabel(authStore.user?.TrangThai) }}
                        </span>
                    </div>

                    <div class="lib-card-warm p-2 px-3 mb-3 small d-flex justify-content-between">
                        <span class="text-secondary">Số lần vi phạm (trễ/mất):</span>
                        <strong :class="(authStore.user?.SoLanViPham || 0) >= 2 ? 'text-danger' : ''">
                            {{ authStore.user?.SoLanViPham || 0 }} / 3
                        </strong>
                    </div>

                    <div v-if="profileMessage" class="alert alert-success py-2 small">
                        {{ profileMessage }}
                    </div>
                    <div v-if="profileError" class="alert alert-danger py-2 small">
                        {{ profileError }}
                    </div>

                    <!-- Chế độ xem -->
                    <template v-if="panelMode === 'view'">
                        <div class="d-flex flex-column gap-2 small mb-4">
                            <div>
                                <span class="text-secondary">Số điện thoại:</span>
                                <div class="fw-medium">{{ authStore.user?.DienThoai || "—" }}</div>
                            </div>
                            <div>
                                <span class="text-secondary">Email:</span>
                                <div class="fw-medium">{{ authStore.user?.Email || "Chưa cập nhật" }}</div>
                            </div>
                            <div class="row g-2">
                                <div class="col-6">
                                    <span class="text-secondary">Ngày sinh:</span>
                                    <div class="fw-medium">{{ formatDate(authStore.user?.NgaySinh) }}</div>
                                </div>
                                <div class="col-6">
                                    <span class="text-secondary">Giới tính:</span>
                                    <div class="fw-medium">{{ authStore.user?.Phai || "—" }}</div>
                                </div>
                            </div>
                            <div>
                                <span class="text-secondary">Địa chỉ:</span>
                                <div class="fw-medium">{{ authStore.user?.DiaChi || "Chưa cập nhật" }}</div>
                            </div>
                        </div>

                        <div class="d-flex flex-column gap-2">
                            <button
                                type="button"
                                class="btn btn-sm btn-lib-outline"
                                @click="panelMode = 'edit'; profileError = ''; profileMessage = ''"
                            >
                                <i class="bi bi-pencil-square me-1"></i>Chỉnh sửa thông tin
                            </button>
                            <button
                                type="button"
                                class="btn btn-sm btn-lib-outline"
                                @click="panelMode = 'password'; profileError = ''; profileMessage = ''"
                            >
                                <i class="bi bi-key me-1"></i>Đổi mật khẩu
                            </button>
                        </div>
                    </template>

                    <!-- Chế độ sửa thông tin -->
                    <form v-else-if="panelMode === 'edit'" @submit.prevent="handleSaveProfile" class="d-flex flex-column gap-2">
                        <div class="row g-2">
                            <div class="col-7">
                                <label class="form-label small mb-1">Họ lót</label>
                                <input v-model="profileForm.HoLot" type="text" class="form-control form-control-sm" required />
                            </div>
                            <div class="col-5">
                                <label class="form-label small mb-1">Tên</label>
                                <input v-model="profileForm.Ten" type="text" class="form-control form-control-sm" required />
                            </div>
                        </div>
                        <div>
                            <label class="form-label small mb-1">Số điện thoại</label>
                            <input v-model="profileForm.DienThoai" type="tel" class="form-control form-control-sm" required />
                        </div>
                        <div>
                            <label class="form-label small mb-1">Email</label>
                            <input v-model="profileForm.Email" type="email" class="form-control form-control-sm" />
                        </div>
                        <div class="row g-2">
                            <div class="col-6">
                                <label class="form-label small mb-1">Ngày sinh</label>
                                <input v-model="profileForm.NgaySinh" type="date" class="form-control form-control-sm" />
                            </div>
                            <div class="col-6">
                                <label class="form-label small mb-1">Giới tính</label>
                                <select v-model="profileForm.Phai" class="form-select form-select-sm">
                                    <option value="Nam">Nam</option>
                                    <option value="Nữ">Nữ</option>
                                    <option value="Khác">Khác</option>
                                </select>
                            </div>
                        </div>
                        <div>
                            <label class="form-label small mb-1">Địa chỉ</label>
                            <input v-model="profileForm.DiaChi" type="text" class="form-control form-control-sm" />
                        </div>
                        <div class="d-flex gap-2 mt-2">
                            <button type="submit" class="btn btn-sm btn-lib-primary flex-grow-1" :disabled="savingProfile">
                                Lưu thay đổi
                            </button>
                            <button type="button" class="btn btn-sm btn-lib-outline" @click="panelMode = 'view'">
                                Hủy
                            </button>
                        </div>
                    </form>

                    <!-- Chế độ đổi mật khẩu -->
                    <form v-else @submit.prevent="handleChangePassword" class="d-flex flex-column gap-2">
                        <div>
                            <label class="form-label small mb-1">Mật khẩu hiện tại</label>
                            <input v-model="passwordForm.matKhauCu" type="password" class="form-control form-control-sm" required />
                        </div>
                        <div>
                            <label class="form-label small mb-1">Mật khẩu mới</label>
                            <input v-model="passwordForm.matKhauMoi" type="password" class="form-control form-control-sm" required />
                        </div>
                        <div>
                            <label class="form-label small mb-1">Xác nhận mật khẩu mới</label>
                            <input v-model="passwordForm.xacNhanMatKhauMoi" type="password" class="form-control form-control-sm" required />
                        </div>
                        <div class="d-flex gap-2 mt-2">
                            <button type="submit" class="btn btn-sm btn-lib-primary flex-grow-1" :disabled="savingProfile">
                                Cập nhật mật khẩu
                            </button>
                            <button type="button" class="btn btn-sm btn-lib-outline" @click="panelMode = 'view'">
                                Hủy
                            </button>
                        </div>
                    </form>
                </div>
            </div>

            <!-- Cột phải: Phiếu mượn & Lịch sử -->
            <div class="col-12 col-lg-8">
                <div class="lib-card p-3 p-md-4">
                    <div class="d-flex flex-wrap gap-2 mb-3 pb-3 border-bottom">
                        <button
                            type="button"
                            class="btn btn-sm"
                            :class="activeTab === 'TatCa' ? 'btn-lib-primary' : 'btn-lib-outline'"
                            @click="selectTab('TatCa')"
                        >
                            Tất cả ({{ counts.TatCa }})
                        </button>
                        <button
                            type="button"
                            class="btn btn-sm"
                            :class="activeTab === 'ChoDuyet' ? 'btn-lib-primary' : 'btn-lib-outline'"
                            @click="selectTab('ChoDuyet')"
                        >
                            Chờ duyệt ({{ counts.ChoDuyet }})
                        </button>
                        <button
                            type="button"
                            class="btn btn-sm"
                            :class="activeTab === 'ChoNhan' ? 'btn-lib-primary' : 'btn-lib-outline'"
                            @click="selectTab('ChoNhan')"
                        >
                            Chờ nhận ({{ counts.ChoNhan }})
                        </button>
                        <button
                            type="button"
                            class="btn btn-sm"
                            :class="activeTab === 'DangMuon' ? 'btn-lib-primary' : 'btn-lib-outline'"
                            @click="selectTab('DangMuon')"
                        >
                            Đang mượn ({{ counts.DangMuon }})
                        </button>
                        <button
                            type="button"
                            class="btn btn-sm"
                            :class="activeTab === 'LichSu' ? 'btn-lib-primary' : 'btn-lib-outline'"
                            @click="selectTab('LichSu')"
                        >
                            Lịch sử ({{ historyCount }})
                        </button>
                    </div>

                    <div v-if="actionMessage" class="alert alert-success py-2 small">
                        <i class="bi bi-check-circle me-1"></i>{{ actionMessage }}
                    </div>

                    <div style="min-height: 240px">
                        <div v-if="loadingBorrows" class="text-center text-secondary py-4 small">
                            <div class="spinner-border spinner-border-sm me-2"></div>Đang tải phiếu mượn...
                        </div>

                        <div v-else-if="borrowError" class="alert alert-danger small mb-0">
                            {{ borrowError }}
                        </div>

                        <div v-else-if="!filteredBorrows.length" class="text-center text-secondary py-5 small">
                            <i class="bi bi-journal-text fs-2 d-block mb-2"></i>
                            Chưa có phiếu mượn nào trong mục này.
                        </div>

                        <div v-else class="d-flex flex-column gap-3">
                        <div v-for="item in filteredBorrows" :key="item._id" class="border rounded p-3">
                            <div class="d-flex flex-wrap align-items-start justify-content-between gap-2 mb-2">
                                <div>
                                    <RouterLink
                                        :to="`/books/${item.MaSach}`"
                                        class="fw-bold text-dark text-decoration-none"
                                    >
                                        {{ item.Sach?.TenSach || item.MaSach }}
                                    </RouterLink>
                                    <div class="small text-secondary">
                                        Mã sách: <code>{{ item.MaSach }}</code>
                                        <span v-if="item.Sach?.TacGia"> • {{ item.Sach.TacGia }}</span>
                                    </div>
                                </div>
                                <span class="status-badge" :class="`status-${item.TrangThai}`">
                                    {{ getStatusLabel(item.TrangThai) }}
                                </span>
                            </div>

                            <div class="row g-2 small text-secondary mb-2">
                                <div class="col-6 col-sm-3">
                                    Ngày đăng ký: <strong class="text-dark">{{ formatDate(item.NgayDangKy) }}</strong>
                                </div>
                                <div class="col-6 col-sm-3">
                                    Ngày nhận: <strong class="text-dark">{{ formatDate(item.NgayMuon) }}</strong>
                                </div>
                                <div class="col-6 col-sm-3">
                                    Hạn trả: <strong class="text-dark">{{ formatDate(item.NgayHenTra) }}</strong>
                                </div>
                                <div class="col-6 col-sm-3">
                                    Ngày trả: <strong class="text-dark">{{ formatDate(item.NgayTra) }}</strong>
                                </div>
                            </div>

                            <div v-if="item.SoNgayTreDuKien > 0" class="alert alert-danger py-1 px-2 small mb-2">
                                Đang quá hạn <strong>{{ item.SoNgayTreDuKien }} ngày</strong> — phí phạt tạm tính:
                                <strong>{{ formatCurrency(item.TienPhatDuKien) }}</strong>
                            </div>

                            <div v-if="item.TienPhat > 0" class="small text-danger fw-medium mb-2">
                                Phí phạt / bồi thường đã ghi nhận: {{ formatCurrency(item.TienPhat) }}
                            </div>

                            <div v-if="item.GhiChu" class="small text-secondary mb-2">
                                <i class="bi bi-chat-left-text me-1"></i>Ghi chú: {{ item.GhiChu }}
                            </div>

                            <div class="d-flex flex-wrap gap-2 pt-2 border-top">
                                <button
                                    v-if="item.TrangThai === 'ChoDuyet' || item.TrangThai === 'ChoNhan'"
                                    type="button"
                                    class="btn btn-sm btn-outline-danger"
                                    :disabled="busyBorrowId === item._id"
                                    @click="handleCancelBorrow(item)"
                                >
                                    Hủy phiếu
                                </button>

                                <button
                                    v-if="canExtend(item)"
                                    type="button"
                                    class="btn btn-sm btn-lib-primary"
                                    :disabled="busyBorrowId === item._id"
                                    @click="handleExtendBorrow(item)"
                                >
                                    <i class="bi bi-calendar-plus me-1"></i>Gia hạn (+7 ngày)
                                </button>

                                <span
                                    v-else-if="item.TrangThai === 'DangMuon' && (item.SoLanGiaHan || 0) >= 1"
                                    class="small text-secondary align-self-center"
                                >
                                    Đã dùng lượt gia hạn (1/1)
                                </span>

                                <RouterLink
                                    v-if="['DangMuon', 'DaTra', 'MatSach'].includes(item.TrangThai)"
                                    :to="`/books/${item.MaSach}`"
                                    class="btn btn-sm btn-lib-outline ms-auto"
                                >
                                    <i class="bi bi-star me-1"></i>Đánh giá sách
                                </RouterLink>
                            </div>
                        </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
