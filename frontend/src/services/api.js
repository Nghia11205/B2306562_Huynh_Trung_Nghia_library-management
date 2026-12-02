import axios from "axios";

const TOKEN_KEY = "ct449_token";
const USER_KEY = "ct449_user";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || "/api",
    timeout: 15000,
});

// Tự động gắn JWT Bearer Token vào mọi request nếu đã đăng nhập
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem(TOKEN_KEY);
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Chuẩn hóa thông báo lỗi tiếng Việt và xử lý token hết hạn (401)
api.interceptors.response.use(
    (response) => response,
    (error) => {
        const status = error.response?.status;
        const requestUrl = error.config?.url || "";
        const isLoginRequest =
            requestUrl.includes("/auth/login") ||
            requestUrl.includes("/auth/staff/login") ||
            requestUrl.includes("/auth/register");

        if (status === 401 && !isLoginRequest) {
            localStorage.removeItem(TOKEN_KEY);
            localStorage.removeItem(USER_KEY);
            if (
                typeof window !== "undefined" &&
                !window.location.pathname.includes("/login")
            ) {
                const target = window.location.pathname.startsWith("/admin")
                    ? "/admin/login"
                    : "/login";
                window.location.assign(target);
            }
        }

        const serverMessage = error.response?.data?.message;
        if (serverMessage) {
            error.friendlyMessage = serverMessage;
        } else if (error.code === "ECONNABORTED") {
            error.friendlyMessage = "Kết nối tới máy chủ quá thời gian chờ";
        } else {
            error.friendlyMessage = "Không thể kết nối tới máy chủ";
        }

        return Promise.reject(error);
    }
);

export function getErrorMessage(error, fallback = "Đã xảy ra lỗi, vui lòng thử lại") {
    return error?.friendlyMessage || error?.response?.data?.message || error?.message || fallback;
}

export default api;
