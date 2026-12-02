import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "@/stores/auth.store";
import ReaderLayout from "@/layouts/ReaderLayout.vue";
import AdminLayout from "@/layouts/AdminLayout.vue";
import HomeView from "@/views/reader/HomeView.vue";
import BookDetailView from "@/views/reader/BookDetailView.vue";
import BorrowCartView from "@/views/reader/BorrowCartView.vue";
import ProfileView from "@/views/reader/ProfileView.vue";
import NotificationsView from "@/views/reader/NotificationsView.vue";
import LoginView from "@/views/reader/LoginView.vue";
import RegisterView from "@/views/reader/RegisterView.vue";
import AdminLoginView from "@/views/admin/AdminLoginView.vue";
import DashboardView from "@/views/admin/DashboardView.vue";
import AdminBorrowsView from "@/views/admin/AdminBorrowsView.vue";
import AdminBooksView from "@/views/admin/AdminBooksView.vue";
import AdminCatalogView from "@/views/admin/AdminCatalogView.vue";
import AdminReadersView from "@/views/admin/AdminReadersView.vue";
import AdminStaffsView from "@/views/admin/AdminStaffsView.vue";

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
                meta: { title: "Tra cứu sách — Thư viện Trực tuyến" },
            },
            {
                path: "books/:id",
                name: "book-detail",
                component: BookDetailView,
                meta: { title: "Chi tiết sách — Thư viện Trực tuyến" },
            },
            {
                path: "login",
                name: "login",
                component: LoginView,
                meta: { title: "Đăng nhập Độc giả", guestOnly: true },
            },
            {
                path: "register",
                name: "register",
                component: RegisterView,
                meta: { title: "Đăng ký thẻ thư viện", guestOnly: true },
            },
            {
                path: "cart",
                name: "borrow-cart",
                component: BorrowCartView,
                meta: { title: "Giỏ mượn sách", requiresAuth: true, roles: ["USER"] },
            },
            {
                path: "profile",
                name: "reader-profile",
                component: ProfileView,
                meta: { title: "Hồ sơ & Lịch sử mượn trả", requiresAuth: true, roles: ["USER"] },
            },
            {
                path: "notifications",
                name: "notifications",
                component: NotificationsView,
                meta: { title: "Thông báo của tôi", requiresAuth: true, roles: ["USER"] },
            },
        ],
    },

    // Cổng Quản trị (Thủ thư & Quản trị viên)
    {
        path: "/admin/login",
        name: "admin-login",
        component: AdminLoginView,
        meta: { title: "Đăng nhập Cổng Quản trị", guestOnly: true },
    },
    {
        path: "/admin",
        component: AdminLayout,
        meta: { requiresAuth: true, roles: ["STAFF", "ADMIN"] },
        children: [
            {
                path: "",
                name: "admin-dashboard",
                component: DashboardView,
                meta: { title: "Tổng quan Thư viện", requiresAuth: true, roles: ["STAFF", "ADMIN"] },
            },
            {
                path: "borrows",
                name: "admin-borrows",
                component: AdminBorrowsView,
                meta: { title: "Quản lý Mượn – Trả sách", requiresAuth: true, roles: ["STAFF", "ADMIN"] },
            },
            {
                path: "books",
                name: "admin-books",
                component: AdminBooksView,
                meta: { title: "Quản lý Kho sách", requiresAuth: true, roles: ["STAFF", "ADMIN"] },
            },
            {
                path: "catalog",
                name: "admin-catalog",
                component: AdminCatalogView,
                meta: { title: "Quản lý NXB & Thể loại", requiresAuth: true, roles: ["STAFF", "ADMIN"] },
            },
            {
                path: "readers",
                name: "admin-readers",
                component: AdminReadersView,
                meta: { title: "Quản lý Độc giả", requiresAuth: true, roles: ["ADMIN"] },
            },
            {
                path: "staffs",
                name: "admin-staffs",
                component: AdminStaffsView,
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
    scrollBehavior() {
        return { top: 0 };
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
