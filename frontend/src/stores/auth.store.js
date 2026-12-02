import { computed, ref } from "vue";
import { defineStore } from "pinia";
import { authService } from "@/services/auth.service";
import { useCartStore } from "@/stores/cart.store";

const TOKEN_KEY = "ct449_token";
const USER_KEY = "ct449_user";

function readStoredUser() {
    try {
        const raw = localStorage.getItem(USER_KEY);
        return raw ? JSON.parse(raw) : null;
    } catch {
        return null;
    }
}

export const useAuthStore = defineStore("auth", () => {
    const token = ref(localStorage.getItem(TOKEN_KEY) || "");
    const user = ref(readStoredUser());
    const initialized = ref(false);

    const isAuthenticated = computed(() => Boolean(token.value && user.value));
    const role = computed(() => user.value?.role || "GUEST");
    const isReader = computed(() => role.value === "USER");
    const isStaff = computed(() => role.value === "STAFF" || role.value === "ADMIN");
    const isAdmin = computed(() => role.value === "ADMIN");
    const displayName = computed(
        () => user.value?.hoTen || user.value?.HoTenNV || user.value?.Ten || "Tài khoản"
    );

    function setSession(newToken, newUser) {
        const prevCode = user.value?.code;
        if (newUser?.role !== "USER" || (prevCode && prevCode !== newUser?.code)) {
            useCartStore().clear();
        }
        token.value = newToken;
        user.value = newUser;
        initialized.value = true;
        localStorage.setItem(TOKEN_KEY, newToken);
        localStorage.setItem(USER_KEY, JSON.stringify(newUser));
    }

    function clearSession() {
        token.value = "";
        user.value = null;
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
        useCartStore().clear();
    }

    async function register(payload) {
        const data = await authService.register(payload);
        setSession(data.token, data.user);
        return data;
    }

    async function loginReader(payload) {
        const data = await authService.loginReader(payload);
        setSession(data.token, data.user);
        return data;
    }

    async function loginStaff(payload) {
        const data = await authService.loginStaff(payload);
        setSession(data.token, data.user);
        return data;
    }

    async function fetchMe() {
        if (!token.value) {
            initialized.value = true;
            return null;
        }
        try {
            const data = await authService.getMe();
            user.value = data.user;
            localStorage.setItem(USER_KEY, JSON.stringify(data.user));
            initialized.value = true;
            return data.user;
        } catch (error) {
            clearSession();
            initialized.value = true;
            throw error;
        }
    }

    async function updateProfile(payload) {
        const data = await authService.updateProfile(payload);
        user.value = data.user;
        localStorage.setItem(USER_KEY, JSON.stringify(data.user));
        return data;
    }

    function logout() {
        clearSession();
    }

    return {
        token,
        user,
        initialized,
        isAuthenticated,
        role,
        isReader,
        isStaff,
        isAdmin,
        displayName,
        register,
        loginReader,
        loginStaff,
        fetchMe,
        updateProfile,
        logout,
    };
});
