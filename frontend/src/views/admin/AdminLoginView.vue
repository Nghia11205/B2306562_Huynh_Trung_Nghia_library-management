<script setup>
import { reactive, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth.store";
import { getErrorMessage } from "@/services/api";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const form = reactive({
    SoDienThoai: "",
    Password: "",
});
const showPassword = ref(false);
const loading = ref(false);
const errorMessage = ref("");

async function handleSubmit() {
    errorMessage.value = "";

    if (!form.SoDienThoai.trim() || !form.Password) {
        errorMessage.value = "Vui lòng nhập số điện thoại và mật khẩu nhân viên";
        return;
    }

    loading.value = true;
    try {
        await authStore.loginStaff({
            SoDienThoai: form.SoDienThoai.trim(),
            Password: form.Password,
        });
        const rawRedirect = route.query.redirect;
        const redirectTarget =
            typeof rawRedirect === "string" && rawRedirect.startsWith("/") && !rawRedirect.startsWith("//")
                ? rawRedirect
                : "/admin";
        router.push(redirectTarget);
    } catch (error) {
        errorMessage.value = getErrorMessage(error, "Đăng nhập không thành công");
    } finally {
        loading.value = false;
    }
}
</script>

<template>
    <div class="min-vh-100 d-flex align-items-center justify-content-center p-3 p-md-4" style="background-color: var(--lib-surface-warm)">
        <div class="lib-card p-4 p-md-5" style="max-width: 440px; width: 100%">
            <div class="text-center mb-4">
                <div
                    class="d-inline-flex align-items-center justify-content-center rounded-circle mb-2"
                    style="width: 50px; height: 50px; background-color: var(--lib-primary); color: #ffffff"
                >
                    <i class="bi bi-shield-lock fs-4"></i>
                </div>
                <h1 class="h4 fw-bold mb-1">Cổng Quản trị Thư viện</h1>
                <p class="text-secondary small mb-0">
                    Đăng nhập dành cho Thủ thư (STAFF) &amp; Quản trị viên (ADMIN)
                </p>
            </div>

            <div v-if="errorMessage" class="alert alert-danger py-2 small" role="alert">
                <i class="bi bi-exclamation-circle me-1"></i>{{ errorMessage }}
            </div>

            <form @submit.prevent="handleSubmit" class="d-flex flex-column gap-3">
                <div>
                    <label for="staffPhone" class="form-label fw-medium small">Số điện thoại nhân viên</label>
                    <input
                        id="staffPhone"
                        v-model="form.SoDienThoai"
                        type="tel"
                        class="form-control"
                        placeholder="Ví dụ: 0901000001"
                        autocomplete="tel"
                        required
                    />
                </div>

                <div>
                    <label for="staffPassword" class="form-label fw-medium small">Mật khẩu</label>
                    <div class="input-group">
                        <input
                            id="staffPassword"
                            v-model="form.Password"
                            :type="showPassword ? 'text' : 'password'"
                            class="form-control"
                            placeholder="Nhập mật khẩu"
                            autocomplete="current-password"
                            required
                        />
                        <button
                            type="button"
                            class="btn btn-lib-outline"
                            @click="showPassword = !showPassword"
                        >
                            <i :class="showPassword ? 'bi bi-eye-slash' : 'bi bi-eye'"></i>
                        </button>
                    </div>
                </div>

                <button type="submit" class="btn btn-lib-primary py-2 mt-1" :disabled="loading">
                    <span v-if="loading" class="spinner-border spinner-border-sm me-2"></span>
                    {{ loading ? "Đang xác thực..." : "Đăng nhập Cổng Quản trị" }}
                </button>
            </form>

            <div class="text-center small mt-4 pt-3 border-top">
                <RouterLink to="/" class="text-secondary">
                    <i class="bi bi-arrow-left me-1"></i>Quay lại Cổng Độc giả
                </RouterLink>
            </div>
        </div>
    </div>
</template>
