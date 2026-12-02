<script setup>
import { onMounted, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import heroImage from "@/assets/library-hero.jpg";
import BookCard from "@/components/BookCard.vue";
import { bookService } from "@/services/book.service";
import { catalogService } from "@/services/catalog.service";
import { useAuthStore } from "@/stores/auth.store";
import { useCartStore } from "@/stores/cart.store";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const cartStore = useCartStore();

const featuredBooks = ref([]);
const categories = ref([]);
const totalTitles = ref(0);
const availableTitles = ref(0);
const searchKeyword = ref("");
const loading = ref(true);
const toastMessage = ref("");
const toastType = ref("success");
let toastTimer = null;

function showToast(message, type = "success") {
    toastMessage.value = message;
    toastType.value = type;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toastMessage.value = "";
    }, 3000);
}

function handleHeroSearch() {
    const q = searchKeyword.value.trim();
    router.push(q ? { path: "/books", query: { search: q } } : { path: "/books" });
}

async function loadHomeData() {
    loading.value = true;
    try {
        const [popularRes, inStockRes, categoriesRes] = await Promise.all([
            bookService.getBooks({ sort: "popular", page: 1, limit: 3 }),
            bookService.getBooks({ inStock: "true", page: 1, limit: 1 }),
            catalogService.getCategories(),
        ]);

        featuredBooks.value = popularRes.books || [];
        totalTitles.value = popularRes.pagination?.total || 0;
        availableTitles.value = inStockRes.pagination?.total || 0;
        categories.value = categoriesRes.categories || [];
    } catch {
        // Giữ bố cục trang chủ ổn định nếu API chưa sẵn sàng
    } finally {
        loading.value = false;
    }
}

function handleAddToCart(book) {
    if (!authStore.isAuthenticated) {
        router.push({ path: "/login", query: { redirect: route.fullPath } });
        return;
    }
    if (!authStore.isReader) {
        showToast("Chỉ tài khoản Độc giả mới sử dụng giỏ mượn sách", "warning");
        return;
    }
    const result = cartStore.addBook(book);
    showToast(result.message, result.ok ? "success" : "warning");
}

onMounted(loadHomeData);
</script>

<template>
    <div class="container lib-fade-up">
        <!-- Hero Banner với ảnh kệ sách thật & thanh tìm kiếm nhanh -->
        <section
            class="rounded-3 overflow-hidden position-relative text-white mb-4 border"
            style="border-color: #163946 !important"
        >
            <img
                :src="heroImage"
                alt="Không gian giá sách thư viện"
                class="position-absolute top-0 start-0 w-100 h-100"
                style="object-fit: cover; object-position: center"
            />
            <div
                class="position-absolute top-0 start-0 w-100 h-100"
                style="
                    background: linear-gradient(
                        90deg,
                        rgba(16, 38, 47, 0.92) 0%,
                        rgba(16, 38, 47, 0.78) 54%,
                        rgba(16, 38, 47, 0.36) 100%
                    );
                "
            ></div>

            <div class="position-relative p-4 p-md-5" style="z-index: 1; max-width: 720px">
                <p class="small fw-semibold text-uppercase mb-2" style="color: #f3c88b; letter-spacing: 0.06em">
                    Cổng thông tin Thư viện
                </p>

                <h1 class="h2 fw-bold mb-3 lh-sm" style="font-size: clamp(1.65rem, 2.8vw, 2.25rem)">
                    Tra cứu học liệu và đăng ký mượn sách trực tuyến
                </h1>

                <p class="mb-4 text-white-50" style="color: rgba(255, 255, 255, 0.85) !important; max-width: 560px">
                    Kiểm tra số lượng sách còn tại kho theo thời gian thực, đặt giữ sách trực tuyến và nhận sách trực tiếp tại quầy thủ thư.
                </p>

                <!-- Tìm kiếm nhanh chuyển sang trang Tra cứu -->
                <form class="mb-3" @submit.prevent="handleHeroSearch">
                    <div class="input-group input-group-lg shadow-sm" style="max-width: 560px">
                        <input
                            v-model="searchKeyword"
                            type="search"
                            class="form-control border-0 fs-6"
                            placeholder="Nhập tên sách, tác giả hoặc mã sách..."
                            aria-label="Tìm kiếm sách"
                        />
                        <button type="submit" class="btn btn-lib-accent px-4 fs-6 fw-semibold">
                            <i class="bi bi-search me-1"></i>Tra cứu
                        </button>
                    </div>
                </form>

                <div class="d-flex flex-wrap align-items-center gap-3 small">
                    <RouterLink to="/books" class="text-white text-decoration-underline fw-medium">
                        Mở danh mục &amp; bộ lọc đầy đủ
                    </RouterLink>
                    <span class="opacity-50">•</span>
                    <RouterLink
                        v-if="!authStore.isAuthenticated"
                        to="/register"
                        class="text-white text-decoration-underline fw-medium"
                    >
                        Đăng ký thẻ độc giả
                    </RouterLink>
                    <RouterLink
                        v-else-if="authStore.isReader"
                        to="/profile"
                        class="text-white text-decoration-underline fw-medium"
                    >
                        Xem phiếu mượn của tôi
                    </RouterLink>
                </div>
            </div>
        </section>

        <!-- Thanh thông số thư viện gọn gàng -->
        <section class="lib-card p-3 p-md-4 mb-5">
            <div class="row g-3 text-center text-md-start">
                <div class="col-6 col-md-3">
                    <div class="text-secondary small mb-1">Kho đầu sách</div>
                    <div class="h5 fw-bold mb-0" style="color: var(--lib-primary)">
                        {{ totalTitles }} đầu sách
                    </div>
                </div>
                <div class="col-6 col-md-3 border-md-start">
                    <div class="text-secondary small mb-1">Sẵn sàng phục vụ</div>
                    <div class="h5 fw-bold mb-0" style="color: var(--lib-primary)">
                        {{ availableTitles }} đầu sách
                    </div>
                </div>
                <div class="col-6 col-md-3">
                    <div class="text-secondary small mb-1">Hạn mức lưu thông</div>
                    <div class="h5 fw-bold mb-0" style="color: var(--lib-primary)">Tối đa 3 quyển</div>
                </div>
                <div class="col-6 col-md-3">
                    <div class="text-secondary small mb-1">Thời hạn mượn</div>
                    <div class="h5 fw-bold mb-0" style="color: var(--lib-primary)">14 ngày / lượt</div>
                </div>
            </div>
        </section>

        <!-- Danh mục thể loại -->
        <section v-if="categories.length" class="mb-5">
            <div class="d-flex align-items-center justify-content-between mb-3">
                <h2 class="h5 fw-bold mb-0" style="color: var(--lib-primary)">Danh mục thể loại</h2>
                <RouterLink to="/books" class="small fw-medium">
                    Tất cả sách <i class="bi bi-arrow-right ms-1"></i>
                </RouterLink>
            </div>
            <div class="row row-cols-1 row-cols-sm-2 row-cols-lg-5 g-3">
                <div v-for="cat in categories" :key="cat.MaTheLoai" class="col">
                    <RouterLink
                        :to="{ path: '/books', query: { maTheLoai: cat.MaTheLoai } }"
                        class="lib-card book-card p-3 d-flex flex-column justify-content-between h-100 text-decoration-none"
                    >
                        <div class="fw-semibold text-dark mb-1">{{ cat.TenTheLoai }}</div>
                        <div class="small text-secondary">{{ cat.SoDauSach }} đầu sách</div>
                    </RouterLink>
                </div>
            </div>
        </section>

        <!-- Sách được mượn nhiều (3 card trên 1 hàng) -->
        <section class="mb-5">
            <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                <div>
                    <h2 class="h5 fw-bold mb-1" style="color: var(--lib-primary)">Sách được mượn nhiều</h2>
                    <p class="small text-secondary mb-0">
                        Những giáo trình và đầu sách được bạn đọc lựa chọn thường xuyên.
                    </p>
                </div>
                <RouterLink to="/books" class="btn btn-sm btn-lib-outline px-3">
                    Tra cứu toàn bộ danh mục <i class="bi bi-arrow-right ms-1"></i>
                </RouterLink>
            </div>

            <div v-if="loading" class="lib-card p-5 text-center text-secondary small">
                <div class="spinner-border spinner-border-sm me-2"></div>Đang tải sách nổi bật...
            </div>

            <div v-else class="row row-cols-1 row-cols-md-3 g-4">
                <div v-for="book in featuredBooks" :key="book.MaSach" class="col">
                    <BookCard :book="book" @add-to-cart="handleAddToCart" />
                </div>
            </div>
        </section>

        <!-- Thông tin phục vụ tại quầy -->
        <section class="lib-card p-4 mb-3" style="background-color: var(--lib-surface-warm); border-color: #e6dfd5">
            <div class="row g-3 align-items-center">
                <div class="col-12 col-lg-8">
                    <h3 class="h6 fw-bold mb-2" style="color: var(--lib-primary)">
                        Thông tin tiếp nhận &amp; trả sách tại quầy
                    </h3>
                    <p class="small text-secondary mb-0">
                        Khi phiếu đăng ký mượn được thủ thư duyệt, bạn đọc vui lòng mang thẻ sinh viên / mã thẻ đến quầy thư viện để nhận sách trong giờ làm việc. Mỗi phiếu được gia hạn trực tuyến thêm 7 ngày trước hạn trả.
                    </p>
                </div>
                <div class="col-12 col-lg-4 small text-secondary border-lg-start">
                    <div class="mb-1">
                        <strong class="text-dark">Thứ 2 – Thứ 6:</strong> 07:30 – 17:00
                    </div>
                    <div class="mb-1">
                        <strong class="text-dark">Thứ 7:</strong> 08:00 – 11:30
                    </div>
                    <div>
                        <strong class="text-dark">Địa điểm:</strong> Khu II, Đường 3/2, Q. Ninh Kiều, TP. Cần Thơ
                    </div>
                </div>
            </div>
        </section>

        <div
            v-if="toastMessage"
            class="position-fixed bottom-0 end-0 m-3 p-3 rounded shadow-sm border"
            :class="toastType === 'success' ? 'bg-white border-success text-success' : 'bg-white border-warning text-dark'"
            style="z-index: 1080; min-width: 260px"
        >
            <div class="d-flex align-items-center gap-2 small fw-medium">
                <i :class="toastType === 'success' ? 'bi bi-check-circle-fill' : 'bi bi-exclamation-triangle-fill text-warning'"></i>
                <span>{{ toastMessage }}</span>
            </div>
        </div>
    </div>
</template>
