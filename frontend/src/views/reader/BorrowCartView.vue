<script setup>
import { computed, onMounted, reactive, ref } from "vue";
import { RouterLink } from "vue-router";
import { useAuthStore } from "@/stores/auth.store";
import { useCartStore } from "@/stores/cart.store";
import { borrowService } from "@/services/borrow.service";
import { getErrorMessage } from "@/services/api";
import { resolveImageUrl } from "@/utils/format";

const authStore = useAuthStore();
const cartStore = useCartStore();
const brokenImages = reactive({});

const activeBorrowCount = ref(0);
const loadingQuota = ref(true);
const ghiChu = ref("Đăng ký mượn trực tuyến");
const submitting = ref(false);
const errorMessage = ref("");
const successMessage = ref("");

const remainingQuota = computed(() => Math.max(0, 3 - activeBorrowCount.value));
const isBlacklisted = computed(() => authStore.user?.TrangThai === "DanhSachDen");
const exceedsQuota = computed(() => cartStore.count > remainingQuota.value);

async function loadQuota() {
    loadingQuota.value = true;
    try {
        await authStore.fetchMe();
        const data = await borrowService.getMyBorrows();
        const c = data.counts || {};
        activeBorrowCount.value = (c.ChoDuyet || 0) + (c.ChoNhan || 0) + (c.DangMuon || 0);
    } catch {
        // Bỏ qua nếu tạm không tải được hạn mức, backend vẫn kiểm tra lại khi submit
    } finally {
        loadingQuota.value = false;
    }
}

async function handleSubmitBorrow() {
    errorMessage.value = "";
    successMessage.value = "";

    if (!cartStore.count) return;
    if (isBlacklisted.value) {
        errorMessage.value = "Thẻ của bạn đang nằm trong danh sách đen, chưa thể đăng ký mượn sách mới.";
        return;
    }
    if (exceedsQuota.value) {
        errorMessage.value = `Bạn chỉ có thể mượn thêm tối đa ${remainingQuota.value} quyển nữa (hạn mức 3 phiếu lưu thông).`;
        return;
    }

    submitting.value = true;
    try {
        const maSachList = cartStore.items.map((item) => item.MaSach);
        await borrowService.createBorrows(maSachList, ghiChu.value.trim());
        cartStore.clear();
        successMessage.value =
            "Đã gửi yêu cầu mượn sách thành công! Thủ thư sẽ kiểm duyệt và thông báo đến bạn.";
        await loadQuota();
    } catch (error) {
        errorMessage.value = getErrorMessage(error, "Gửi yêu cầu mượn sách thất bại");
    } finally {
        submitting.value = false;
    }
}

onMounted(loadQuota);
</script>

<template>
    <div class="container">
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4 pb-3 border-bottom">
            <div>
                <h1 class="h4 fw-bold mb-1" style="color: var(--lib-primary)">Giỏ mượn sách</h1>
                <p class="text-secondary small mb-0">
                    Kiểm tra các đầu sách đã chọn và gửi yêu cầu mượn tới thủ thư.
                </p>
            </div>
            <RouterLink to="/books" class="btn btn-sm btn-lib-outline">
                <i class="bi bi-plus-circle me-1"></i>Chọn thêm sách
            </RouterLink>
        </div>

        <div v-if="isBlacklisted" class="alert alert-warning small mb-4">
            <i class="bi bi-exclamation-triangle-fill me-2"></i>
            <strong>Thẻ đang thuộc Danh sách đen:</strong> Bạn tạm thời không thể gửi yêu cầu mượn mới cho đến khi Quản trị viên gỡ hạn chế.
        </div>

        <div v-if="successMessage" class="lib-card p-4 text-center mb-4">
            <i class="bi bi-check-circle-fill text-success fs-1 d-block mb-2"></i>
            <h2 class="h5 fw-bold mb-2">Đăng ký mượn thành công</h2>
            <p class="text-secondary small mb-3">{{ successMessage }}</p>
            <div class="d-flex justify-content-center gap-2">
                <RouterLink to="/profile" class="btn btn-sm btn-lib-primary">
                    Theo dõi trạng thái phiếu
                </RouterLink>
                <RouterLink to="/books" class="btn btn-sm btn-lib-outline">
                    Tiếp tục tra cứu sách
                </RouterLink>
            </div>
        </div>

        <div v-else-if="!cartStore.count" class="lib-card p-5 text-center">
            <i class="bi bi-bag fs-1 text-secondary d-block mb-2"></i>
            <h2 class="h5 fw-semibold mb-1">Giỏ mượn của bạn đang trống</h2>
            <p class="text-secondary small mb-3">
                Hãy chọn những đầu sách cần mượn từ danh mục thư viện (tối đa 3 quyển cùng lúc).
            </p>
            <RouterLink to="/books" class="btn btn-sm btn-lib-primary">
                <i class="bi bi-search me-1"></i>Tra cứu danh mục sách
            </RouterLink>
        </div>

        <div v-else class="row g-4">
            <!-- Danh sách sách trong giỏ -->
            <div class="col-12 col-lg-8">
                <div class="lib-card overflow-hidden">
                    <div class="px-3 py-2 border-bottom d-flex align-items-center justify-content-between" style="background-color: var(--lib-surface-warm)">
                        <span class="fw-semibold small">
                            Danh sách sách đã chọn ({{ cartStore.count }}/3)
                        </span>
                        <button
                            type="button"
                            class="btn btn-sm btn-link text-danger text-decoration-none p-0"
                            @click="cartStore.clear()"
                        >
                            Xóa tất cả
                        </button>
                    </div>

                    <div class="divide-y">
                        <div
                            v-for="item in cartStore.items"
                            :key="item.MaSach"
                            class="p-3 border-bottom d-flex align-items-center gap-3"
                        >
                            <RouterLink
                                :to="`/books/${item.MaSach}`"
                                class="flex-shrink-0 rounded border overflow-hidden d-flex align-items-center justify-content-center"
                                style="width: 60px; height: 80px; background-color: var(--lib-primary-soft)"
                            >
                                <img
                                    v-if="resolveImageUrl(item.HinhAnh) && !brokenImages[item.MaSach]"
                                    :src="resolveImageUrl(item.HinhAnh)"
                                    :alt="item.TenSach"
                                    class="w-100 h-100 object-fit-cover"
                                    @error="brokenImages[item.MaSach] = true"
                                />
                                <i v-else class="bi bi-book fs-4" style="color: var(--lib-primary)"></i>
                            </RouterLink>

                            <div class="flex-grow-1 min-w-0">
                                <RouterLink :to="`/books/${item.MaSach}`" class="fw-semibold text-dark d-block text-truncate">
                                    {{ item.TenSach }}
                                </RouterLink>
                                <div class="small text-secondary">{{ item.TacGia }}</div>
                                <div class="small text-secondary mt-1">
                                    Mã: <code>{{ item.MaSach }}</code> • Còn {{ item.SoQuyen }} quyển
                                </div>
                            </div>

                            <button
                                type="button"
                                class="btn btn-sm btn-outline-danger"
                                title="Bỏ khỏi giỏ"
                                @click="cartStore.removeBook(item.MaSach)"
                            >
                                <i class="bi bi-trash"></i>
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Cột xác nhận gửi yêu cầu -->
            <div class="col-12 col-lg-4">
                <div class="lib-card-warm p-3 p-md-4">
                    <h2 class="h6 fw-bold mb-3">Xác nhận đăng ký mượn</h2>

                    <div class="d-flex flex-column gap-2 small mb-3 pb-3 border-bottom">
                        <div class="d-flex justify-content-between">
                            <span class="text-secondary">Số sách trong giỏ:</span>
                            <strong>{{ cartStore.count }} quyển</strong>
                        </div>
                        <div class="d-flex justify-content-between">
                            <span class="text-secondary">Phiếu đang lưu thông:</span>
                            <strong>{{ loadingQuota ? "..." : `${activeBorrowCount} / 3` }}</strong>
                        </div>
                        <div class="d-flex justify-content-between">
                            <span class="text-secondary">Hạn mức còn lại:</span>
                            <strong :class="exceedsQuota ? 'text-danger' : 'text-success'">
                                {{ loadingQuota ? "..." : `${remainingQuota} quyển` }}
                            </strong>
                        </div>
                        <div class="d-flex justify-content-between">
                            <span class="text-secondary">Thời hạn mượn chuẩn:</span>
                            <span>14 ngày từ khi nhận sách</span>
                        </div>
                    </div>

                    <div v-if="exceedsQuota && !loadingQuota" class="alert alert-danger py-2 small">
                        Số sách trong giỏ vượt quá hạn mức còn lại ({{ remainingQuota }} quyển). Vui lòng bỏ bớt sách.
                    </div>

                    <div v-if="errorMessage" class="alert alert-danger py-2 small">
                        {{ errorMessage }}
                    </div>

                    <div class="mb-3">
                        <label class="form-label small fw-medium">Ghi chú gửi thủ thư</label>
                        <textarea
                            v-model="ghiChu"
                            rows="2"
                            class="form-control form-control-sm"
                            placeholder="Ví dụ: Em xin nhận sách vào sáng mai..."
                        ></textarea>
                    </div>

                    <button
                        type="button"
                        class="btn btn-lib-accent w-100 py-2"
                        :disabled="submitting || isBlacklisted || (!loadingQuota && exceedsQuota)"
                        @click="handleSubmitBorrow"
                    >
                        <span v-if="submitting" class="spinner-border spinner-border-sm me-2"></span>
                        {{ submitting ? "Đang gửi yêu cầu..." : "Gửi yêu cầu mượn sách" }}
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>
