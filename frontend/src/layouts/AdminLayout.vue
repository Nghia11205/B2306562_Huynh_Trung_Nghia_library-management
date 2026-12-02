<script setup>
import { onMounted, ref, watch } from "vue";
import { RouterLink, RouterView, useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth.store";
import { adminService } from "@/services/admin.service";
import { formatDateTime } from "@/utils/format";
import { resolveNotificationLink } from "@/utils/notification";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const sidebarOpen = ref(false);
const notifications = ref([]);
const unreadCount = ref(0);

async function loadStaffNotifications() {
    if (!authStore.isStaff) return;
    try {
        const data = await adminService.getNotifications({ limit: 8 });
        notifications.value = data.notifications || [];
        unreadCount.value = data.unreadCount || 0;
    } catch {
        // Không làm gián đoạn giao diện nếu thông báo tải lỗi tạm thời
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

function handleLogout() {
    authStore.logout();
    router.push("/admin/login");
}

watch(
    () => route.fullPath,
    () => {
        sidebarOpen.value = false;
        loadStaffNotifications();
    }
);

onMounted(loadStaffNotifications);
</script>

<template>
    <div class="min-vh-100 d-flex" style="background-color: var(--lib-bg)">
        <!-- Lớp phủ mobile khi mở sidebar -->
        <div
            v-if="sidebarOpen"
            class="position-fixed top-0 start-0 w-100 h-100 bg-dark bg-opacity-50 d-lg-none"
            style="z-index: 1035"
            @click="sidebarOpen = false"
        ></div>

        <!-- Sidebar trái cố định -->
        <aside
            class="admin-sidebar bg-white border-end d-flex flex-column flex-shrink-0"
            :class="{ 'is-open': sidebarOpen }"
            style="width: 256px; border-color: var(--lib-border) !important"
        >
            <div class="p-3 border-bottom d-flex align-items-center justify-content-between">
                <RouterLink to="/admin" class="d-flex align-items-center gap-2 text-decoration-none">
                    <span
                        class="d-inline-flex align-items-center justify-content-center rounded"
                        style="width: 34px; height: 34px; background-color: var(--lib-primary); color: #ffffff"
                    >
                        <i class="bi bi-book-half"></i>
                    </span>
                    <div>
                        <div class="fw-bold small lh-sm" style="color: var(--lib-primary)">
                            Quản trị Thư viện
                        </div>
                        <span class="badge bg-light text-secondary border" style="font-size: 0.68rem">
                            {{ authStore.isAdmin ? "QUẢN TRỊ VIÊN" : "THỦ THƯ" }}
                        </span>
                    </div>
                </RouterLink>
                <button
                    type="button"
                    class="btn btn-sm btn-link text-secondary d-lg-none p-0"
                    @click="sidebarOpen = false"
                >
                    <i class="bi bi-x-lg"></i>
                </button>
            </div>

            <nav class="p-3 flex-grow-1 overflow-auto d-flex flex-column gap-1">
                <div class="text-uppercase text-secondary fw-semibold px-2 mb-1" style="font-size: 0.7rem">
                    Nghiệp vụ thư viện
                </div>

                <RouterLink
                    to="/admin"
                    class="admin-nav-link"
                    :class="{ active: route.name === 'admin-dashboard' }"
                >
                    <i class="bi bi-speedometer2"></i>
                    <span>Tổng quan thống kê</span>
                </RouterLink>

                <RouterLink
                    to="/admin/borrows"
                    class="admin-nav-link"
                    :class="{ active: route.name === 'admin-borrows' }"
                >
                    <i class="bi bi-arrow-left-right"></i>
                    <span>Quản lý Mượn – Trả</span>
                </RouterLink>

                <RouterLink
                    to="/admin/books"
                    class="admin-nav-link"
                    :class="{ active: route.name === 'admin-books' }"
                >
                    <i class="bi bi-journals"></i>
                    <span>Quản lý Kho sách</span>
                </RouterLink>

                <RouterLink
                    to="/admin/catalog"
                    class="admin-nav-link"
                    :class="{ active: route.name === 'admin-catalog' }"
                >
                    <i class="bi bi-tags"></i>
                    <span>NXB &amp; Thể loại</span>
                </RouterLink>

                <template v-if="authStore.isAdmin">
                    <div
                        class="text-uppercase text-secondary fw-semibold px-2 mt-3 mb-1"
                        style="font-size: 0.7rem"
                    >
                        Quản trị hệ thống
                    </div>

                    <RouterLink
                        to="/admin/readers"
                        class="admin-nav-link"
                        :class="{ active: route.name === 'admin-readers' }"
                    >
                        <i class="bi bi-people"></i>
                        <span>Quản lý Độc giả</span>
                    </RouterLink>

                    <RouterLink
                        to="/admin/staffs"
                        class="admin-nav-link"
                        :class="{ active: route.name === 'admin-staffs' }"
                    >
                        <i class="bi bi-person-badge"></i>
                        <span>Quản lý Nhân viên</span>
                    </RouterLink>
                </template>
            </nav>

            <div class="p-3 border-top d-flex flex-column gap-2">
                <RouterLink to="/" class="btn btn-sm btn-lib-outline w-100 text-start">
                    <i class="bi bi-box-arrow-up-right me-2"></i>Xem Cổng Độc giả
                </RouterLink>
                <button type="button" class="btn btn-sm btn-outline-danger w-100 text-start" @click="handleLogout">
                    <i class="bi bi-box-arrow-right me-2"></i>Đăng xuất
                </button>
            </div>
        </aside>

        <!-- Phần nội dung bên phải -->
        <div class="flex-grow-1 d-flex flex-column min-w-0">
            <!-- Topbar -->
            <header class="bg-white border-bottom px-3 px-md-4 py-2 d-flex align-items-center justify-content-between sticky-top">
                <div class="d-flex align-items-center gap-2">
                    <button
                        type="button"
                        class="btn btn-sm btn-lib-outline d-lg-none"
                        @click="sidebarOpen = true"
                    >
                        <i class="bi bi-list fs-5"></i>
                    </button>
                    <div class="fw-semibold text-truncate">{{ route.meta.title || "Quản trị" }}</div>
                </div>

                <div class="d-flex align-items-center gap-3">
                    <!-- Dropdown thông báo nhân viên -->
                    <div class="dropdown">
                        <button
                            type="button"
                            class="btn btn-sm btn-lib-outline position-relative"
                            data-bs-toggle="dropdown"
                            aria-expanded="false"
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
                            style="width: min(320px, calc(100vw - 24px))"
                        >
                            <div class="px-3 py-2 border-bottom d-flex align-items-center justify-content-between small">
                                <span class="fw-semibold">Thông báo hệ thống</span>
                                <button
                                    v-if="unreadCount > 0"
                                    type="button"
                                    class="btn btn-sm btn-link p-0 text-decoration-none"
                                    @click.stop="handleMarkAllRead"
                                >
                                    Đọc tất cả
                                </button>
                            </div>
                            <div style="max-height: 280px; overflow-y: auto">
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
                        </div>
                    </div>

                    <div class="text-end small d-none d-sm-block">
                        <div class="fw-semibold lh-sm">{{ authStore.displayName }}</div>
                        <div class="text-secondary" style="font-size: 0.75rem">
                            {{ authStore.user?.MSNV }} • {{ authStore.role }}
                        </div>
                    </div>
                </div>
            </header>

            <main class="flex-grow-1 p-3 p-md-4">
                <RouterView v-slot="{ Component }">
                    <Transition name="page-fade" mode="out-in">
                        <component :is="Component" />
                    </Transition>
                </RouterView>
            </main>
        </div>
    </div>
</template>

<style scoped>
.admin-nav-link {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    padding: 0.55rem 0.75rem;
    border-radius: 8px;
    font-size: 0.9rem;
    font-weight: 500;
    color: var(--lib-text-muted);
    transition: background-color 0.15s ease, color 0.15s ease;
}

.admin-nav-link:hover {
    background-color: var(--lib-surface-warm);
    color: var(--lib-primary);
}

.admin-nav-link.active {
    background-color: var(--lib-primary-soft);
    color: var(--lib-primary);
    font-weight: 600;
}

@media (max-width: 991.98px) {
    .admin-sidebar {
        position: fixed;
        top: 0;
        bottom: 0;
        left: 0;
        z-index: 1040;
        transform: translateX(-100%);
        transition: transform 0.2s ease-in-out;
    }

    .admin-sidebar.is-open {
        transform: translateX(0);
    }
}
</style>
