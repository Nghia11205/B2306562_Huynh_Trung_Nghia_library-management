<script setup>
import { reactive, ref } from "vue";
import { RouterLink, useRoute, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth.store";
import { getErrorMessage } from "@/services/api";

const route = useRoute();
const router = useRouter();
const authStore = useAuthStore();

const form = reactive({
    DienThoai: "",
    MatKhau: "",
});
const showPassword = ref(false);
const loading = ref(false);
const errorMessage = ref("");

async function handleSubmit() {
    errorMessage.value = "";

    if (!form.DienThoai.trim() || !form.MatKhau) {
        errorMessage.value = "Vui lòng nhập đầy đủ số điện thoại và mật khẩu";
        return;
    }

    loading.value = true;
    try {
        await authStore.loginReader({
            DienThoai: form.DienThoai.trim(),
            MatKhau: form.MatKhau,
        });
        const rawRedirect = route.query.redirect;
        const redirectTarget =
            typeof rawRedirect === "string" && rawRedirect.startsWith("/") && !rawRedirect.startsWith("//")
                ? rawRedirect
                : "/";
        router.push(redirectTarget);
    } catch (error) {
        errorMessage.value = getErrorMessage(error, "Đăng nhập không thành công");
    } finally {
        loading.value = false;
    }
}
</script>

<template>
    <div class="container py-3 py-md-4">
        <div class="row justify-content-center">
            <div class="col-12 col-sm-10 col-md-7 col-lg-5">
                <div class="lib-card p-4 p-md-5">
                    <div class="text-center mb-4">
                        <div
                            class="d-inline-flex align-items-center justify-content-center rounded-circle mb-2"
                            style="width: 48px; height: 48px; background-color: var(--lib-primary-soft); color: var(--lib-primary)"
                        >
                            <i class="bi bi-person-badge fs-4"></i>
                        </div>
                        <h1 class="h4 fw-bold mb-1">Đăng nhập Độc giả</h1>
                        <p class="text-secondary small mb-0">
                            Đăng nhập bằng số điện thoại đã đăng ký thẻ thư viện
                        </p>
                    </div>

                    <div v-if="errorMessage" class="alert alert-danger py-2 small" role="alert">
                        <i class="bi bi-exclamation-circle me-1"></i>{{ errorMessage }}
                    </div>

                    <form @submit.prevent="handleSubmit" class="d-flex flex-column gap-3">
                        <div>
                            <label for="readerPhone" class="form-label fw-medium small">Số điện thoại</label>
                            <input
                                id="readerPhone"
                                v-model="form.DienThoai"
                                type="tel"
                                class="form-control"
                                placeholder="Ví dụ: 0912345678"
                                autocomplete="tel"
                                required
                            />
                        </div>

                        <div>
                            <label for="readerPassword" class="form-label fw-medium small">Mật khẩu</label>
                            <div class="input-group">
                                <input
                                    id="readerPassword"
                                    v-model="form.MatKhau"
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
                            {{ loading ? "Đang đăng nhập..." : "Đăng nhập" }}
                        </button>
                    </form>

                    <hr class="my-4" />

                    <div class="text-center small d-flex flex-column gap-2">
                        <div>
                            Chưa có thẻ thư viện?
                            <RouterLink to="/register" class="fw-semibold">Đăng ký ngay</RouterLink>
                        </div>
                        <div>
                            <RouterLink to="/admin/login" class="text-secondary">
                                <i class="bi bi-shield-lock me-1"></i>Đăng nhập dành cho Thủ thư / Quản trị viên
                            </RouterLink>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
