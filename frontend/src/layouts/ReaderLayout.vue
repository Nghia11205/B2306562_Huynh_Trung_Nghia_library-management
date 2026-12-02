<script setup>
import { ref, watch } from "vue";
import { RouterLink, RouterView, useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth.store";
import { useCartStore } from "@/stores/cart.store";
import { adminService } from "@/services/admin.service";
import { formatDateTime } from "@/utils/format";
import { resolveNotificationLink } from "@/utils/notification";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();
const cartStore = useCartStore();

const quickSearch = ref(String(route.query.search || ""));
const notifications = ref([]);
const unreadCount = ref(0);
const navbarCollapseRef = ref(null);
const navbarTogglerRef = ref(null);

watch(
    () => route.query.search,
    (val) => {
        quickSearch.value = String(val || "");
    }
);

async function loadUnreadNotifications() {
    if (!authStore.isReader) {
        unreadCount.value = 0;
        notifications.value = [];
        return;
    }
    try {
        const data = await adminService.getNotifications({ limit: 8 });
        notifications.value = data.notifications || [];
        unreadCount.value = data.unreadCount || 0;
    } catch {
        unreadCount.value = 0;
        notifications.value = [];
    }
}

async function handleMarkAllRead() {
    try {
        await adminService.markAllNotificationsRead();
        unreadCount.value = 0;
        notifications.value = notifications.value.map((n) => ({ ...n, DaDoc: true }));
    } catch {
        // Bỏ qua lỗi phụ
    }
}

async function handleNotificationClick(item) {
    if (!item.DaDoc) {
        item.DaDoc = true;
        unreadCount.value = Math.max(0, unreadCount.value - 1);
        try {
            await adminService.markNotificationRead(item._id);
        } catch {
            // Không chặn điều hướng nếu đánh dấu đã đọc lỗi tạm thời
        }
    }
    router.push(resolveNotificationLink(item, authStore.role));
}

watch(
    () => [authStore.isAuthenticated, authStore.role, route.fullPath],
    () => {
        if (navbarCollapseRef.value?.classList.contains("show")) {
            navbarTogglerRef.value?.click();
        }
        loadUnreadNotifications();
    },
    { immediate: true }
);

function handleQuickSearch() {
    const keyword = quickSearch.value.trim();
    router.push({
        path: "/books",
        query: keyword ? { search: keyword } : {},
    });
}

function handleLogout() {
    authStore.logout();
    unreadCount.value = 0;
    notifications.value = [];
    if (route.meta.requiresAuth) {
        router.push("/");
    }
}
</script>

<template>
    <div class="min-vh-100 d-flex flex-column">
        <!-- Thanh điều hướng chính -->
        <header class="bg-white border-bottom sticky-top" style="border-color: var(--lib-border) !important">
            <nav class="navbar navbar-expand-lg py-2">
                <div class="container">
                    <RouterLink to="/" class="navbar-brand d-flex align-items-center gap-2 fw-bold m-0" style="color: var(--lib-primary)">
                        <span
                            class="d-inline-flex align-items-center justify-content-center rounded"
                            style="width: 36px; height: 36px; background-color: var(--lib-primary); color: #ffffff"
                        >
                            <i class="bi bi-journal-bookmark-fill"></i>
                        </span>
                        <span class="fs-5">Thư viện Sách</span>
                    </RouterLink>

                    <button
                        ref="navbarTogglerRef"
                        class="navbar-toggler"
                        type="button"
                        data-bs-toggle="collapse"
                        data-bs-target="#readerNavbar"
                        aria-controls="readerNavbar"
                        aria-expanded="false"
                        aria-label="Mở menu"
                    >
                        <span class="navbar-toggler-icon"></span>
                    </button>

                    <div id="readerNavbar" ref="navbarCollapseRef" class="collapse navbar-collapse gap-3 mt-3 mt-lg-0">
                        <!-- Ô tìm kiếm nhanh -->
                        <form class="d-flex flex-grow-1 mx-lg-3" style="max-width: 460px" @submit.prevent="handleQuickSearch">
                            <div class="input-group">
                                <input
                                    v-model="quickSearch"
                                    type="search"
                                    class="form-control"
                                    placeholder="Tìm tên sách, tác giả, mã sách..."
                                    aria-label="Tìm kiếm sách"
                                />
                                <button type="submit" class="btn btn-lib-primary">
                                    <i class="bi bi-search"></i>
                                </button>
                            </div>
                        </form>

                        <!-- Điều hướng & Tài khoản -->
                        <div class="d-flex align-items-center flex-wrap gap-2 ms-lg-auto">
                            <RouterLink
                                to="/"
                                class="btn btn-sm text-decoration-none fw-medium"
                                :class="route.name === 'home' ? 'btn-lib-outline' : 'btn-link'"
                                style="color: var(--lib-primary)"
                            >
                                Trang chủ
                            </RouterLink>
                            <RouterLink
                                to="/books"
                                class="btn btn-sm text-decoration-none fw-medium"
                                :class="route.name === 'catalog' ? 'btn-lib-outline' : 'btn-link'"
                                style="color: var(--lib-primary)"
                            >
                                Tra cứu sách
                            </RouterLink>

                            <!-- Khách chưa đăng nhập -->
                            <template v-if="!authStore.isAuthenticated">
                                <RouterLink to="/login" class="btn btn-sm btn-lib-outline px-3">
                                    Đăng nhập
                                </RouterLink>
                                <RouterLink to="/register" class="btn btn-sm btn-lib-primary px-3">
                                    Đăng ký thẻ
                                </RouterLink>
                            </template>

                            <!-- Độc giả (USER) -->
                            <template v-else-if="authStore.isReader">
                                <RouterLink to="/cart" class="btn btn-sm btn-lib-outline position-relative px-3">
                                    <i class="bi bi-bag me-1"></i>Giỏ mượn
                                    <span
                                        v-if="cartStore.count > 0"
                                        class="badge rounded-pill ms-1"
                                        style="background-color: var(--lib-accent); color: #ffffff"
                                    >
                                        {{ cartStore.count }}
                                    </span>
                                </RouterLink>

                                <div class="dropdown">
                                    <button
                                        type="button"
                                        class="btn btn-sm btn-lib-outline position-relative"
                                        data-bs-toggle="dropdown"
                                        aria-expanded="false"
                                        title="Thông báo"
                                    >
                                        <i class="bi bi-bell"></i>
                                        <span
                                            v-if="unreadCount > 0"
                                            class="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger"
                                        >
                                            {{ unreadCount > 9 ? "9+" : unreadCount }}
                                        </span>
                                    </button>
                                    <div
                                        class="dropdown-menu dropdown-menu-end shadow-sm p-0"
                                        style="width: min(340px, calc(100vw - 24px))"
                                    >
                                        <div class="px-3 py-2 border-bottom d-flex align-items-center justify-content-between small">
                                            <span class="fw-semibold">Thông báo của tôi</span>
                                            <button
                                                v-if="unreadCount > 0"
                                                type="button"
                                                class="btn btn-sm btn-link p-0 text-decoration-none"
                                                @click.stop="handleMarkAllRead"
                                            >
                                                Đọc tất cả
                                            </button>
                                        </div>
                                        <div style="max-height: 300px; overflow-y: auto">
                                            <div v-if="!notifications.length" class="p-3 text-center small text-secondary">
                                                Chưa có thông báo nào.
                                            </div>
                                            <button
                                                v-for="item in notifications"
                                                :key="item._id"
                                                type="button"
                                                class="dropdown-item text-wrap px-3 py-2 border-bottom small text-start"
                                                :style="!item.DaDoc ? 'background-color: var(--lib-surface-warm)' : ''"
                                                @click="handleNotificationClick(item)"
                                            >
                                                <div class="d-flex align-items-start gap-2">
                                                    <span
                                                        class="mt-1 rounded-circle flex-shrink-0"
                                                        :style="{
                                                            width: '8px',
                                                            height: '8px',
                                                            backgroundColor: item.DaDoc ? '#d1d5db' : 'var(--lib-accent)',
                                                        }"
                                                    ></span>
                                                    <div class="flex-grow-1">
                                                        <div class="fw-semibold">{{ item.TieuDe }}</div>
                                                        <div class="text-secondary">{{ item.NoiDung }}</div>
                                                        <div class="text-secondary mt-1" style="font-size: 0.72rem">
                                                            {{ formatDateTime(item.ThoiGian) }}
                                                        </div>
                                                    </div>
                                                </div>
                                            </button>
                                        </div>
                                        <RouterLink
                                            to="/notifications"
                                            class="dropdown-item text-center small fw-semibold py-2"
                                            style="color: var(--lib-primary)"
                                        >
                                            Xem tất cả thông báo
                                        </RouterLink>
                                    </div>
                                </div>

                                <div class="dropdown">
                                    <button
                                        class="btn btn-sm btn-lib-primary dropdown-toggle d-flex align-items-center gap-2"
                                        type="button"
                                        data-bs-toggle="dropdown"
                                        aria-expanded="false"
                                    >
                                        <i class="bi bi-person-circle"></i>
                                        <span>{{ authStore.displayName }}</span>
                                    </button>
                                    <ul class="dropdown-menu dropdown-menu-end shadow-sm">
                                        <li class="px-3 py-2 border-bottom small">
                                            <div class="fw-semibold">{{ authStore.displayName }}</div>
                                            <div class="text-secondary">Mã thẻ: {{ authStore.user?.MaDocGia }}</div>
                                        </li>
                                        <li>
                                            <RouterLink to="/profile" class="dropdown-item">
                                                <i class="bi bi-person-vcard me-2"></i>Hồ sơ &amp; Lịch sử mượn
                                            </RouterLink>
                                        </li>
                                        <li>
                                            <RouterLink to="/notifications" class="dropdown-item">
                                                <i class="bi bi-bell me-2"></i>Thông báo của tôi
                                            </RouterLink>
                                        </li>
                                        <li><hr class="dropdown-divider" /></li>
                                        <li>
                                            <button type="button" class="dropdown-item text-danger" @click="handleLogout">
                                                <i class="bi bi-box-arrow-right me-2"></i>Đăng xuất
                                            </button>
                                        </li>
                                    </ul>
                                </div>
                            </template>

                            <!-- Nhân viên / Quản trị viên (STAFF / ADMIN) -->
                            <template v-else>
                                <RouterLink to="/admin" class="btn btn-sm btn-lib-accent px-3">
                                    <i class="bi bi-speedometer2 me-1"></i>Cổng Quản trị
                                </RouterLink>
                                <button type="button" class="btn btn-sm btn-lib-outline" @click="handleLogout">
                                    Đăng xuất
                                </button>
                            </template>
                        </div>
                    </div>
                </div>
            </nav>
        </header>

        <!-- Nội dung từng trang với hiệu ứng chuyển trang nhẹ nhàng -->
        <main class="flex-grow-1 py-4">
            <RouterView v-slot="{ Component }">
                <Transition name="page-fade" mode="out-in">
                    <component :is="Component" />
                </Transition>
            </RouterView>
        </main>

        <!-- Chân trang ấm áp với nội quy thư viện -->
        <footer class="border-top py-5 mt-auto" style="background-color: var(--lib-surface-warm); border-color: var(--lib-border) !important">
            <div class="container">
                <div class="row g-4 small text-secondary lh-lg">
                    <div class="col-md-5">
                        <div class="fw-bold fs-6 mb-2" style="color: var(--lib-primary)">
                            <i class="bi bi-journal-bookmark-fill me-2"></i>Thư viện Sách Trực tuyến
                        </div>
                        <p class="mb-2">
                            Hệ thống tra cứu học liệu, đăng ký mượn sách trực tuyến và theo dõi lịch sử mượn trả minh bạch.
                        </p>
                        <div>Khu II, Đường 3/2, P. Xuân Khánh, Q. Ninh Kiều, TP. Cần Thơ</div>
                    </div>
                    <div class="col-md-4">
                        <div class="fw-semibold text-dark fs-6 mb-2">Quy định mượn – trả</div>
                        <ul class="list-unstyled mb-0 d-flex flex-column gap-2">
                            <li>Tối đa 3 quyển đang lưu thông cùng lúc.</li>
                            <li>Thời hạn mượn chuẩn: 14 ngày từ khi nhận sách.</li>
                            <li>Gia hạn tối đa 1 lần (+7 ngày) trước hạn trả.</li>
                            <li>Phí trễ hạn: 5.000đ/ngày; vi phạm 3 lần bị tạm khóa mượn.</li>
                        </ul>
                    </div>
                    <div class="col-md-3">
                        <div class="fw-semibold text-dark fs-6 mb-2">Liên kết nhanh</div>
                        <ul class="list-unstyled mb-0 d-flex flex-column gap-2">
                            <li><RouterLink to="/">Trang chủ thư viện</RouterLink></li>
                            <li><RouterLink to="/books">Tra cứu danh mục sách</RouterLink></li>
                            <li v-if="!authStore.isAuthenticated">
                                <RouterLink to="/login">Đăng nhập Độc giả</RouterLink>
                            </li>
                            <li v-if="!authStore.isAuthenticated">
                                <RouterLink to="/register">Đăng ký thẻ thư viện</RouterLink>
                            </li>
                            <li>
                                <RouterLink :to="authStore.isStaff ? '/admin' : '/admin/login'">
                                    Dành cho Thủ thư &amp; Quản trị
                                </RouterLink>
                            </li>
                        </ul>
                    </div>
                </div>
            </div>
        </footer>
    </div>
</template>
