<script setup>
import { computed, onMounted, reactive, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";
import BookCard from "@/components/BookCard.vue";
import { bookService } from "@/services/book.service";
import { catalogService } from "@/services/catalog.service";
import { getErrorMessage } from "@/services/api";
import { useAuthStore } from "@/stores/auth.store";
import { useCartStore } from "@/stores/cart.store";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const cartStore = useCartStore();

const books = ref([]);
const publishers = ref([]);
const categories = ref([]);
const pagination = ref({
    page: 1,
    limit: 6,
    total: 0,
    totalPages: 1,
});

const filters = reactive({
    search: String(route.query.search || ""),
    maTheLoai: String(route.query.maTheLoai || ""),
    maNXB: String(route.query.maNXB || ""),
    inStock: route.query.inStock === "true",
    sort: String(route.query.sort || "newest"),
    page: Number(route.query.page) || 1,
});

// Tách tải lần đầu và tải lại để giữ nguyên lưới sách đang hiển thị -> tránh giật màn hình
const initialLoading = ref(true);
const refetching = ref(false);
const errorMessage = ref("");
const toastMessage = ref("");
const toastType = ref("success");
const resultsAnchor = ref(null);
let toastTimer = null;

const hasActiveFilters = computed(
    () => Boolean(filters.search || filters.maTheLoai || filters.maNXB || filters.inStock)
);

function showToast(message, type = "success") {
    toastMessage.value = message;
    toastType.value = type;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
        toastMessage.value = "";
    }, 3000);
}

async function loadCatalogOptions() {
    try {
        const [pubData, catData] = await Promise.all([
            catalogService.getPublishers(),
            catalogService.getCategories(),
        ]);
        publishers.value = pubData.publishers || [];
        categories.value = catData.categories || [];
    } catch {
        // Không chặn trang tra cứu nếu danh mục phụ tải lỗi tạm thời
    }
}

async function fetchBooks() {
    if (!books.value.length && initialLoading.value) {
        initialLoading.value = true;
    } else {
        refetching.value = true;
    }
    errorMessage.value = "";

    try {
        const params = {
            page: filters.page,
            limit: 6, // 3 card/hàng x 2 hàng = 6 cuốn/trang cân đối
            sort: filters.sort,
        };
        if (filters.search.trim()) params.search = filters.search.trim();
        if (filters.maTheLoai) params.maTheLoai = filters.maTheLoai;
        if (filters.maNXB) params.maNXB = filters.maNXB;
        if (filters.inStock) params.inStock = "true";

        const data = await bookService.getBooks(params);
        books.value = data.books || [];
        pagination.value = data.pagination || { page: 1, limit: 6, total: 0, totalPages: 1 };
    } catch (error) {
        errorMessage.value = getErrorMessage(error, "Không thể tải danh sách sách");
    } finally {
        initialLoading.value = false;
        refetching.value = false;
    }
}

function syncUrlQuery() {
    const query = {};
    if (filters.search.trim()) query.search = filters.search.trim();
    if (filters.maTheLoai) query.maTheLoai = filters.maTheLoai;
    if (filters.maNXB) query.maNXB = filters.maNXB;
    if (filters.inStock) query.inStock = "true";
    if (filters.sort !== "newest") query.sort = filters.sort;
    if (filters.page > 1) query.page = String(filters.page);

    router.replace({ path: "/books", query });
}

function applyFilters(resetPage = true) {
    if (resetPage) filters.page = 1;
    syncUrlQuery();
    fetchBooks();
}

function resetFilters() {
    filters.search = "";
    filters.maTheLoai = "";
    filters.maNXB = "";
    filters.inStock = false;
    filters.sort = "newest";
    filters.page = 1;
    applyFilters(false);
}

function goToPage(pageNumber) {
    if (pageNumber < 1 || pageNumber > pagination.value.totalPages || pageNumber === filters.page) {
        return;
    }
    filters.page = pageNumber;
    syncUrlQuery();
    fetchBooks();

    if (resultsAnchor.value) {
        resultsAnchor.value.scrollIntoView({ behavior: "smooth", block: "start" });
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

watch(
    () => route.query,
    (q) => {
        const nextSearch = String(q.search || "");
        const nextCat = String(q.maTheLoai || "");
        const nextPub = String(q.maNXB || "");
        const nextStock = q.inStock === "true";
        const nextSort = String(q.sort || "newest");
        const nextPage = Number(q.page) || 1;

        const changed =
            nextSearch !== filters.search ||
            nextCat !== filters.maTheLoai ||
            nextPub !== filters.maNXB ||
            nextStock !== filters.inStock ||
            nextSort !== filters.sort ||
            nextPage !== filters.page;

        if (changed) {
            filters.search = nextSearch;
            filters.maTheLoai = nextCat;
            filters.maNXB = nextPub;
            filters.inStock = nextStock;
            filters.sort = nextSort;
            filters.page = nextPage;
            fetchBooks();
        }
    }
);

onMounted(() => {
    loadCatalogOptions();
    fetchBooks();
});
</script>

<template>
    <div class="container lib-fade-up">
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4 pb-3 border-bottom">
            <div>
                <h1 class="h4 fw-bold mb-1" style="color: var(--lib-primary)">
                    Tra cứu danh mục sách thư viện
                </h1>
                <p class="text-secondary small mb-0">
                    Tìm kiếm đầu sách theo tên, tác giả, thể loại, nhà xuất bản và kiểm tra tồn kho theo thời gian thực.
                </p>
            </div>
            <div v-if="authStore.isReader" class="small text-secondary">
                Giỏ mượn hiện tại:
                <strong style="color: var(--lib-accent)">{{ cartStore.count }} / 3 quyển</strong>
            </div>
        </div>

        <div class="row g-4">
            <!-- Cột trái: Bộ lọc -->
            <aside class="col-12 col-lg-3">
                <div class="lib-card p-3 p-md-4 sticky-lg-top" style="top: 84px">
                    <div class="d-flex align-items-center justify-content-between mb-3">
                        <h2 class="h6 fw-bold mb-0">
                            <i class="bi bi-funnel me-1"></i>Bộ lọc tìm kiếm
                        </h2>
                        <button
                            v-if="hasActiveFilters"
                            type="button"
                            class="btn btn-sm btn-link p-0 text-decoration-none"
                            @click="resetFilters"
                        >
                            Đặt lại
                        </button>
                    </div>

                    <form @submit.prevent="applyFilters(true)" class="d-flex flex-column gap-3">
                        <div>
                            <label class="form-label small fw-medium mb-1">Từ khóa</label>
                            <input
                                v-model="filters.search"
                                type="search"
                                class="form-control form-control-sm"
                                placeholder="Tên sách, tác giả, mã..."
                            />
                        </div>

                        <div>
                            <label class="form-label small fw-medium mb-1">Thể loại</label>
                            <select
                                v-model="filters.maTheLoai"
                                class="form-select form-select-sm"
                                @change="applyFilters(true)"
                            >
                                <option value="">Tất cả thể loại</option>
                                <option
                                    v-for="cat in categories"
                                    :key="cat.MaTheLoai"
                                    :value="cat.MaTheLoai"
                                >
                                    {{ cat.TenTheLoai }} ({{ cat.SoDauSach }})
                                </option>
                            </select>
                        </div>

                        <div>
                            <label class="form-label small fw-medium mb-1">Nhà xuất bản</label>
                            <select
                                v-model="filters.maNXB"
                                class="form-select form-select-sm"
                                @change="applyFilters(true)"
                            >
                                <option value="">Tất cả nhà xuất bản</option>
                                <option
                                    v-for="pub in publishers"
                                    :key="pub.MaNXB"
                                    :value="pub.MaNXB"
                                >
                                    {{ pub.TenNXB }} ({{ pub.SoDauSach }})
                                </option>
                            </select>
                        </div>

                        <div class="form-check">
                            <input
                                id="inStockCheck"
                                v-model="filters.inStock"
                                class="form-check-input"
                                type="checkbox"
                                @change="applyFilters(true)"
                            />
                            <label class="form-check-label small" for="inStockCheck" style="cursor: pointer">
                                Chỉ hiển thị sách còn trong kho
                            </label>
                        </div>

                        <button type="submit" class="btn btn-sm btn-lib-primary w-100">
                            <i class="bi bi-search me-1"></i>Tìm kiếm
                        </button>
                    </form>
                </div>
            </aside>

            <!-- Cột phải: Kết quả 3 card mỗi hàng -->
            <section ref="resultsAnchor" class="col-12 col-lg-9" style="scroll-margin-top: 84px">
                <div class="lib-card-warm px-3 py-2 mb-3 d-flex flex-wrap align-items-center justify-content-between gap-2">
                    <div class="small text-secondary d-flex align-items-center gap-2">
                        <span>
                            Hiển thị <strong>{{ books.length }}</strong> / <strong>{{ pagination.total }}</strong> đầu sách
                        </span>
                        <span v-if="refetching" class="spinner-border spinner-border-sm text-secondary" role="status"></span>
                    </div>
                    <div class="d-flex align-items-center gap-2">
                        <label for="sortSelect" class="small text-secondary text-nowrap mb-0">Sắp xếp:</label>
                        <select
                            id="sortSelect"
                            v-model="filters.sort"
                            class="form-select form-select-sm"
                            style="width: auto"
                            @change="applyFilters(true)"
                        >
                            <option value="newest">Mới cập nhật</option>
                            <option value="popular">Mượn nhiều nhất</option>
                            <option value="name_asc">Tên sách A – Z</option>
                            <option value="price_asc">Đơn giá tăng dần</option>
                            <option value="price_desc">Đơn giá giảm dần</option>
                        </select>
                    </div>
                </div>

                <!-- Chỉ hiện khung loading lớn ở lần tải đầu tiên -->
                <div v-if="initialLoading" class="lib-card p-5 text-center text-secondary">
                    <div class="spinner-border spinner-border-sm me-2" role="status"></div>
                    Đang tải danh mục sách...
                </div>

                <div v-else-if="errorMessage" class="lib-card p-4 text-center">
                    <div class="text-danger mb-2">
                        <i class="bi bi-exclamation-triangle me-1"></i>{{ errorMessage }}
                    </div>
                    <button type="button" class="btn btn-sm btn-lib-primary" @click="fetchBooks">
                        Thử lại
                    </button>
                </div>

                <div v-else-if="!books.length" class="lib-card p-5 text-center">
                    <i class="bi bi-journal-x fs-1 text-secondary d-block mb-2"></i>
                    <div class="fw-semibold mb-1">Không tìm thấy đầu sách phù hợp</div>
                    <p class="text-secondary small mb-3">
                        Thử thay đổi từ khóa tìm kiếm hoặc bỏ bớt điều kiện lọc.
                    </p>
                    <button v-if="hasActiveFilters" type="button" class="btn btn-sm btn-lib-outline" @click="resetFilters">
                        Xem tất cả đầu sách
                    </button>
                </div>

                <!-- Lưới 3 card/hàng, giữ nguyên DOM khi lọc để không bị giật trang -->
                <div v-else class="book-grid-wrap" :class="{ 'is-refetching': refetching }">
                    <div class="row row-cols-1 row-cols-sm-2 row-cols-xl-3 g-3">
                        <div v-for="book in books" :key="book.MaSach" class="col">
                            <BookCard :book="book" @add-to-cart="handleAddToCart" />
                        </div>
                    </div>

                    <nav
                        v-if="pagination.totalPages > 1"
                        aria-label="Phân trang sách"
                        class="mt-4 d-flex justify-content-center"
                    >
                        <ul class="pagination pagination-sm mb-0">
                            <li class="page-item" :class="{ disabled: pagination.page <= 1 }">
                                <button
                                    type="button"
                                    class="page-link"
                                    @click="goToPage(pagination.page - 1)"
                                >
                                    Trước
                                </button>
                            </li>
                            <li
                                v-for="pageNum in pagination.totalPages"
                                :key="pageNum"
                                class="page-item"
                                :class="{ active: pageNum === pagination.page }"
                            >
                                <button
                                    type="button"
                                    class="page-link"
                                    :style="pageNum === pagination.page ? 'background-color: var(--lib-primary); border-color: var(--lib-primary); color: #fff' : 'color: var(--lib-primary)'"
                                    @click="goToPage(pageNum)"
                                >
                                    {{ pageNum }}
                                </button>
                            </li>
                            <li class="page-item" :class="{ disabled: pagination.page >= pagination.totalPages }">
                                <button
                                    type="button"
                                    class="page-link"
                                    @click="goToPage(pagination.page + 1)"
                                >
                                    Sau
                                </button>
                            </li>
                        </ul>
                    </nav>
                </div>
            </section>
        </div>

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
