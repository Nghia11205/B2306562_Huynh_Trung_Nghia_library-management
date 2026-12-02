import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/auth.store";
import ReaderLayout from "@/layouts/ReaderLayout.vue";
import HomeView from "@/views/reader/HomeView.vue";

const routes = [
    // Cổng Độc giả sử dụng khung ReaderLayout
    {
        path: "/",
        component: ReaderLayout,
        children: [
            {
                path: "",
                name: "home",
                component: HomeView,
                meta: { title: "Trang chủ — Thư viện Sách Trực tuyến" },
            },
            {
                path: "books",
                name: "catalog",
                component: () => import("@/views/reader/CatalogView.vue"),
                meta: { title: "Tra cứu sách — Thư viện Trực tuyến" },
            },
            {
                path: "books/:id",
                name: "book-detail",
                component: () => import("@/views/reader/BookDetailView.vue"),
                meta: { title: "Chi tiết sách — Thư viện Trực tuyến" },
            },
            {
                path: "login",
                name: "login",
                component: () => import("@/views/reader/LoginView.vue"),
                meta: { title: "Đăng nhập Độc giả", guestOnly: true },
            },
            {
                path: "register",
                name: "register",
                component: () => import("@/views/reader/RegisterView.vue"),
                meta: { title: "Đăng ký thẻ thư viện", guestOnly: true },
            },
            {
                path: "cart",
                name: "borrow-cart",
                component: () => import("@/views/reader/BorrowCartView.vue"),
                meta: { title: "Giỏ mượn sách", requiresAuth: true, roles: ["USER"] },
            },
            {
                path: "profile",
                name: "reader-profile",
                component: () => import("@/views/reader/ProfileView.vue"),
                meta: { title: "Hồ sơ & Lịch sử mượn trả", requiresAuth: true, roles: ["USER"] },
            },
            {
                path: "notifications",
                name: "notifications",
                component: () => import("@/views/reader/NotificationsView.vue"),
                meta: { title: "Thông báo của tôi", requiresAuth: true, roles: ["USER"] },
            },
        ],
    },

    // Cổng Quản trị (tách chunk riêng cho AdminLayout & Chart.js)
    {
        path: "/admin/login",
        name: "admin-login",
        component: () => import("@/views/admin/AdminLoginView.vue"),
        meta: { title: "Đăng nhập Cổng Quản trị", guestOnly: true },
    },
    {
        path: "/admin",
        component: () => import("@/layouts/AdminLayout.vue"),
        meta: { requiresAuth: true, roles: ["STAFF", "ADMIN"] },
        children: [
            {
                path: "",
                name: "admin-dashboard",
                component: () => import("@/views/admin/DashboardView.vue"),
                meta: { title: "Tổng quan Thư viện", requiresAuth: true, roles: ["STAFF", "ADMIN"] },
            },
            {
                path: "borrows",
                name: "admin-borrows",
                component: () => import("@/views/admin/AdminBorrowsView.vue"),
                meta: { title: "Quản lý Mượn – Trả sách", requiresAuth: true, roles: ["STAFF", "ADMIN"] },
            },
            {
                path: "books",
                name: "admin-books",
                component: () => import("@/views/admin/AdminBooksView.vue"),
                meta: { title: "Quản lý Kho sách", requiresAuth: true, roles: ["STAFF", "ADMIN"] },
            },
            {
                path: "catalog",
                name: "admin-catalog",
                component: () => import("@/views/admin/AdminCatalogView.vue"),
                meta: { title: "Quản lý NXB & Thể loại", requiresAuth: true, roles: ["STAFF", "ADMIN"] },
            },
            {
                path: "readers",
                name: "admin-readers",
                component: () => import("@/views/admin/AdminReadersView.vue"),
                meta: { title: "Quản lý Độc giả", requiresAuth: true, roles: ["ADMIN"] },
            },
            {
                path: "staffs",
                name: "admin-staffs",
                component: () => import("@/views/admin/AdminStaffsView.vue"),
                meta: { title: "Quản lý Nhân viên", requiresAuth: true, roles: ["ADMIN"] },
            },
        ],
    },

    // Điều hướng mặc định nếu không khớp route
    {
        path: "/:pathMatch(.*)*",
        redirect: "/",
    },
];

const router = createRouter({
    history: createWebHistory(),
    routes,
    scrollBehavior(to, from, savedPosition) {
        if (savedPosition) {
            return savedPosition;
        }
        // Không cuộn nhảy trang khi chỉ thay đổi query bộ lọc/checkbox trên cùng một trang
        if (to.path === from.path) {
            return false;
        }
        return { top: 0, behavior: "smooth" };
    },
});

// Navigation Guard đồng bộ phiên đăng nhập và kiểm tra phân quyền trước khi vào route
router.beforeEach(async (to) => {
    const authStore = useAuthStore();

    if (!authStore.initialized && authStore.token) {
        try {
            await authStore.fetchMe();
        } catch {
            // Token không còn hiệu lực đã được xóa trong fetchMe
        }
    }

    if (to.meta.title) {
        document.title = to.meta.title;
    }

    // Chặn người đã đăng nhập quay lại trang đăng nhập/đăng ký
    if (to.meta.guestOnly && authStore.isAuthenticated) {
        return authStore.isStaff ? "/admin" : "/";
    }

    // Chưa đăng nhập mà truy cập route cần quyền -> chuyển về đúng cổng đăng nhập
    if (to.meta.requiresAuth && !authStore.isAuthenticated) {
        const loginRoute = to.path.startsWith("/admin") ? "/admin/login" : "/login";
        return { path: loginRoute, query: { redirect: to.fullPath } };
    }

    // Kiểm tra vai trò được phép (USER / STAFF / ADMIN)
    if (to.meta.roles && !to.meta.roles.includes(authStore.role)) {
        return authStore.isStaff ? "/admin" : "/";
    }

    return true;
});

export default router;
