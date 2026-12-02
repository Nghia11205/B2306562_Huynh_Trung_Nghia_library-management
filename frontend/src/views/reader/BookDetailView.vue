<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { bookService } from "@/services/book.service";
import { getErrorMessage } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useCartStore } from "@/stores/cart.store";
import { formatCurrency, formatDateTime, resolveImageUrl } from "@/utils/format";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const cartStore = useCartStore();

const book = ref(null);
const reviews = ref([]);
const summary = ref({
    diemTrungBinh: 0,
    soLuotDanhGia: 0,
    phanBoSao: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
});
const canReview = ref(false);
const hasReviewed = ref(false);

const loading = ref(true);
const errorMessage = ref("");
const actionNotice = ref("");
const actionOk = ref(true);
const imgBroken = ref(false);

const reviewForm = reactive({
    SoSao: 5,
    NoiDung: "",
});
const submittingReview = ref(false);
const reviewError = ref("");

const coverUrl = computed(() => resolveImageUrl(book.value?.HinhAnh));
const inCart = computed(() => (book.value ? cartStore.hasBook(book.value.MaSach) : false));
const isOutOfStock = computed(() => (book.value?.SoQuyen || 0) <= 0);

function getStarPercent(star) {
    const total = summary.value.soLuotDanhGia || 0;
    if (!total) return 0;
    const count = summary.value.phanBoSao?.[star] || 0;
    return Math.round((count / total) * 100);
}

async function loadData() {
    const idOrCode = route.params.id;
    loading.value = true;
    errorMessage.value = "";
    imgBroken.value = false;

    try {
        const [bookData, reviewData] = await Promise.all([
            bookService.getBook(idOrCode),
            bookService.getReviews(idOrCode),
        ]);
        book.value = bookData.book;
        reviews.value = reviewData.reviews || [];
        summary.value = reviewData.summary || {
            diemTrungBinh: 0,
            soLuotDanhGia: 0,
            phanBoSao: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
        };
        canReview.value = Boolean(reviewData.canReview);
        hasReviewed.value = Boolean(reviewData.hasReviewed);
    } catch (error) {
        errorMessage.value = getErrorMessage(error, "Không thể tải thông tin sách");
    } finally {
        loading.value = false;
    }
}

function handleAddToCart() {
    if (!book.value) return;
    if (!authStore.isAuthenticated) {
        router.push({ path: "/login", query: { redirect: route.fullPath } });
        return;
    }
    const result = cartStore.addBook(book.value);
    actionOk.value = Boolean(result.ok);
    actionNotice.value = result.message;
}

async function handleSubmitReview() {
    reviewError.value = "";
    if (!reviewForm.NoiDung.trim()) {
        reviewError.value = "Vui lòng nhập nội dung nhận xét";
        return;
    }

    submittingReview.value = true;
    try {
        await bookService.createReview(book.value.MaSach, {
            SoSao: reviewForm.SoSao,
            NoiDung: reviewForm.NoiDung.trim(),
        });
        reviewForm.NoiDung = "";
        reviewForm.SoSao = 5;
        await loadData();
    } catch (error) {
        reviewError.value = getErrorMessage(error, "Không thể gửi đánh giá");
    } finally {
        submittingReview.value = false;
    }
}

async function handleDeleteReview(reviewId) {
    if (!window.confirm("Bạn chắc chắn muốn xóa đánh giá này?")) return;
    try {
        await bookService.deleteReview(book.value.MaSach, reviewId);
        await loadData();
    } catch (error) {
        alert(getErrorMessage(error, "Không thể xóa đánh giá"));
    }
}

function canDeleteReview(review) {
    if (!authStore.isAuthenticated) return false;
    if (authStore.isStaff) return true;
    return authStore.isReader && review.MaDocGia === authStore.user?.MaDocGia;
}

watch(
    () => route.params.id,
    () => {
        loadData();
    }
);

onMounted(loadData);
</script>

<template>
    <div class="container">
        <div v-if="loading" class="lib-card p-5 text-center text-secondary">
            <div class="spinner-border spinner-border-sm me-2"></div>
            Đang tải thông tin chi tiết sách...
        </div>

        <div v-else-if="errorMessage" class="lib-card p-4 text-center">
            <div class="text-danger mb-3">
                <i class="bi bi-exclamation-circle me-1"></i>{{ errorMessage }}
            </div>
            <RouterLink to="/books" class="btn btn-sm btn-lib-outline">
                <i class="bi bi-arrow-left me-1"></i>Quay lại danh mục sách
            </RouterLink>
        </div>

        <template v-else-if="book">
            <!-- Breadcrumb -->
            <nav aria-label="breadcrumb" class="mb-3">
                <ol class="breadcrumb small mb-0">
                    <li class="breadcrumb-item">
                        <RouterLink to="/">Trang chủ</RouterLink>
                    </li>
                    <li class="breadcrumb-item">
                        <RouterLink :to="{ path: '/books', query: { maTheLoai: book.MaTheLoai } }">
                            {{ book.TenTheLoai || "Sách" }}
                        </RouterLink>
                    </li>
                    <li class="breadcrumb-item active text-truncate" style="max-width: 280px" aria-current="page">
                        {{ book.TenSach }}
                    </li>
                </ol>
            </nav>

            <!-- Thông tin chi tiết sách -->
            <div class="lib-card p-3 p-md-4 mb-4">
                <div class="row g-4">
                    <div class="col-12 col-md-4 col-lg-3">
                        <div class="book-cover-box rounded border">
                            <img
                                v-if="coverUrl && !imgBroken"
                                :src="coverUrl"
                                :alt="book.TenSach"
                                @error="imgBroken = true"
                            />
                            <div v-else class="book-cover-placeholder">
                                <i class="bi bi-book fs-1 opacity-75"></i>
                                <div class="fw-semibold px-2">{{ book.TenSach }}</div>
                                <span class="small text-secondary">{{ book.MaSach }}</span>
                            </div>
                        </div>
                    </div>

                    <div class="col-12 col-md-8 col-lg-9 d-flex flex-column">
                        <div class="d-flex flex-wrap align-items-center gap-2 mb-2">
                            <span class="badge bg-light text-dark border">{{ book.MaSach }}</span>
                            <span
                                class="badge"
                                style="background-color: var(--lib-primary-soft); color: var(--lib-primary)"
                            >
                                {{ book.TenTheLoai }}
                            </span>
                            <span class="badge" :class="isOutOfStock ? 'bg-secondary' : 'bg-success'">
                                {{ isOutOfStock ? "Tạm hết sách" : `Còn ${book.SoQuyen} quyển trong kho` }}
                            </span>
                        </div>

                        <h1 class="h3 fw-bold mb-2">{{ book.TenSach }}</h1>

                        <div class="d-flex flex-wrap align-items-center gap-3 small text-secondary mb-3">
                            <span>
                                <i class="bi bi-star-fill text-warning me-1"></i>
                                <strong class="text-dark">{{ summary.diemTrungBinh || "Chưa có" }}</strong>
                                ({{ summary.soLuotDanhGia }} đánh giá)
                            </span>
                            <span>•</span>
                            <span>
                                <i class="bi bi-journal-check me-1"></i>
                                Đã mượn <strong>{{ book.LuotMuon || 0 }}</strong> lượt
                            </span>
                        </div>

                        <div class="row g-2 small mb-3 p-3 rounded" style="background-color: var(--lib-surface-warm)">
                            <div class="col-sm-6">
                                <span class="text-secondary">Tác giả / Nguồn gốc:</span>
                                <div class="fw-semibold">{{ book.TacGia }}</div>
                            </div>
                            <div class="col-sm-6">
                                <span class="text-secondary">Nhà xuất bản:</span>
                                <div class="fw-semibold">{{ book.TenNXB || book.MaNXB }}</div>
                                <div v-if="book.DiaChiNXB" class="text-secondary" style="font-size: 0.8rem">
                                    {{ book.DiaChiNXB }}
                                </div>
                            </div>
                            <div class="col-sm-6">
                                <span class="text-secondary">Năm xuất bản:</span>
                                <div class="fw-semibold">{{ book.NamXuatBan }}</div>
                            </div>
                            <div class="col-sm-6">
                                <span class="text-secondary">Đơn giá (mức bồi thường nếu mất):</span>
                                <div class="fw-semibold" style="color: var(--lib-primary)">
                                    {{ formatCurrency(book.DonGia) }}
                                </div>
                            </div>
                        </div>

                        <div class="mb-4">
                            <div class="fw-semibold small mb-1">Giới thiệu nội dung</div>
                            <p class="text-secondary small mb-0">
                                {{ book.MoTa || "Chưa có mô tả chi tiết cho đầu sách này." }}
                            </p>
                        </div>

                        <div
                            v-if="actionNotice"
                            class="alert py-2 small mb-3"
                            :class="actionOk ? 'alert-success' : 'alert-warning'"
                        >
                            {{ actionNotice }}
                        </div>

                        <!-- Hành động -->
                        <div class="mt-auto d-flex flex-wrap gap-2">
                            <template v-if="!authStore.isAuthenticated">
                                <button
                                    type="button"
                                    class="btn btn-lib-accent px-4"
                                    :disabled="isOutOfStock"
                                    @click="handleAddToCart"
                                >
                                    <i class="bi bi-box-arrow-in-right me-2"></i>Đăng nhập để mượn sách
                                </button>
                            </template>

                            <template v-else-if="authStore.isReader">
                                <button
                                    type="button"
                                    class="btn btn-lib-accent px-4"
                                    :disabled="isOutOfStock || inCart"
                                    @click="handleAddToCart"
                                >
                                    <i :class="inCart ? 'bi bi-check2-circle' : 'bi bi-bag-plus'" class="me-2"></i>
                                    {{ inCart ? "Đã thêm vào giỏ mượn" : "Thêm vào giỏ mượn" }}
                                </button>
                                <RouterLink v-if="cartStore.count > 0" to="/cart" class="btn btn-lib-primary">
                                    Xem giỏ mượn ({{ cartStore.count }}/3)
                                </RouterLink>
                            </template>

                            <template v-else>
                                <RouterLink to="/admin/books" class="btn btn-lib-primary">
                                    <i class="bi bi-pencil-square me-2"></i>Quản lý trong Cổng Quản trị
                                </RouterLink>
                            </template>

                            <RouterLink to="/books" class="btn btn-lib-outline">
                                <i class="bi bi-arrow-left me-1"></i>Danh mục sách
                            </RouterLink>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Khu vực Đánh giá & Nhận xét -->
            <div class="lib-card p-3 p-md-4">
                <h2 class="h5 fw-bold mb-4" style="color: var(--lib-primary)">
                    Đánh giá &amp; Nhận xét từ độc giả
                </h2>

                <div class="row g-4">
                    <!-- Tổng quan điểm sao -->
                    <div class="col-12 col-lg-4">
                        <div class="lib-card-warm p-3 p-md-4 h-100">
                            <div class="text-center mb-3">
                                <div class="display-6 fw-bold" style="color: var(--lib-primary)">
                                    {{ summary.diemTrungBinh || "0.0" }}
                                </div>
                                <div class="text-warning mb-1">
                                    <i
                                        v-for="s in 5"
                                        :key="s"
                                        class="bi mx-1"
                                        :class="s <= Math.round(summary.diemTrungBinh) ? 'bi-star-fill' : 'bi-star'"
                                    ></i>
                                </div>
                                <div class="small text-secondary">
                                    {{ summary.soLuotDanhGia }} lượt đánh giá
                                </div>
                            </div>

                            <div class="d-flex flex-column gap-2">
                                <div v-for="star in [5, 4, 3, 2, 1]" :key="star" class="d-flex align-items-center gap-2 small">
                                    <span class="text-nowrap" style="width: 42px">{{ star }} sao</span>
                                    <div class="progress flex-grow-1" style="height: 8px">
                                        <div
                                            class="progress-bar bg-warning"
                                            :style="{ width: `${getStarPercent(star)}%` }"
                                        ></div>
                                    </div>
                                    <span class="text-secondary text-end" style="width: 24px">
                                        {{ summary.phanBoSao?.[star] || 0 }}
                                    </span>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Form đánh giá + Danh sách nhận xét -->
                    <div class="col-12 col-lg-8">
                        <!-- Form gửi đánh giá nếu đủ điều kiện -->
                        <div v-if="authStore.isReader && canReview" class="border rounded p-3 mb-4">
                            <div class="fw-semibold mb-2">Viết đánh giá của bạn</div>
                            <div v-if="reviewError" class="alert alert-danger py-2 small">
                                {{ reviewError }}
                            </div>
                            <form @submit.prevent="handleSubmitReview">
                                <div class="mb-2 d-flex align-items-center gap-2">
                                    <span class="small text-secondary">Chọn số sao:</span>
                                    <div class="d-flex gap-1">
                                        <button
                                            v-for="star in 5"
                                            :key="star"
                                            type="button"
                                            class="btn btn-sm p-1 border-0"
                                            @click="reviewForm.SoSao = star"
                                        >
                                            <i
                                                class="bi fs-5"
                                                :class="star <= reviewForm.SoSao ? 'bi-star-fill text-warning' : 'bi-star text-secondary'"
                                            ></i>
                                        </button>
                                    </div>
                                    <span class="small fw-semibold">({{ reviewForm.SoSao }}/5)</span>
                                </div>
                                <textarea
                                    v-model="reviewForm.NoiDung"
                                    rows="3"
                                    class="form-control mb-2"
                                    placeholder="Chia sẻ cảm nhận về nội dung hoặc chất lượng sách..."
                                    maxlength="1000"
                                ></textarea>
                                <button type="submit" class="btn btn-sm btn-lib-primary" :disabled="submittingReview">
                                    <span v-if="submittingReview" class="spinner-border spinner-border-sm me-1"></span>
                                    Gửi đánh giá
                                </button>
                            </form>
                        </div>

                        <div v-else class="alert alert-light border small text-secondary mb-4">
                            <template v-if="!authStore.isAuthenticated">
                                Vui lòng <RouterLink to="/login" class="fw-semibold">đăng nhập</RouterLink> bằng tài khoản độc giả đã từng mượn sách này để gửi đánh giá.
                            </template>
                            <template v-else-if="authStore.isReader && hasReviewed">
                                Bạn đã gửi đánh giá cho đầu sách này.
                            </template>
                            <template v-else-if="authStore.isReader">
                                Chỉ độc giả đã từng mượn cuốn sách này mới có thể viết nhận xét.
                            </template>
                            <template v-else>
                                Quản trị viên và thủ thư có thể xem hoặc gỡ nhận xét không phù hợp.
                            </template>
                        </div>

                        <!-- Danh sách đánh giá -->
                        <div v-if="!reviews.length" class="text-center text-secondary small py-4">
                            Chưa có nhận xét nào cho đầu sách này.
                        </div>

                        <div v-else class="d-flex flex-column gap-3">
                            <div v-for="item in reviews" :key="item._id" class="border rounded p-3">
                                <div class="d-flex align-items-start justify-content-between gap-2 mb-2">
                                    <div>
                                        <div class="fw-semibold small">{{ item.TenDocGia }}</div>
                                        <div class="d-flex align-items-center gap-2 small">
                                            <span class="text-warning">
                                                <i
                                                    v-for="s in 5"
                                                    :key="s"
                                                    class="bi"
                                                    :class="s <= item.SoSao ? 'bi-star-fill' : 'bi-star'"
                                                ></i>
                                            </span>
                                            <span class="text-secondary">{{ formatDateTime(item.NgayDanhGia) }}</span>
                                        </div>
                                    </div>
                                    <button
                                        v-if="canDeleteReview(item)"
                                        type="button"
                                        class="btn btn-sm btn-outline-danger py-0 px-2"
                                        @click="handleDeleteReview(item._id)"
                                    >
                                        Xóa
                                    </button>
                                </div>
                                <p class="small text-dark mb-0" style="white-space: pre-line">
                                    {{ item.NoiDung }}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </template>
    </div>
</template>
