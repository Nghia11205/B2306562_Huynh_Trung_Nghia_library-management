<script setup>
import { reactive, ref } from "vue";
import { RouterLink, useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth.store";
import { getErrorMessage } from "@/services/api";

const router = useRouter();
const authStore = useAuthStore();

const form = reactive({
    HoLot: "",
    Ten: "",
    DienThoai: "",
    Email: "",
    NgaySinh: "",
    Phai: "Nam",
    DiaChi: "",
    MatKhau: "",
    XacNhanMatKhau: "",
});

const showPassword = ref(false);
const loading = ref(false);
const errorMessage = ref("");

async function handleSubmit() {
    errorMessage.value = "";

    if (!form.HoLot.trim() || !form.Ten.trim() || !form.DienThoai.trim() || !form.MatKhau) {
        errorMessage.value = "Vui lòng điền đầy đủ các trường bắt buộc";
        return;
    }
    if (!/^\d{9,11}$/.test(form.DienThoai.trim())) {
        errorMessage.value = "Số điện thoại phải gồm từ 9 đến 11 chữ số";
        return;
    }
    if (form.MatKhau.length < 6) {
        errorMessage.value = "Mật khẩu phải có ít nhất 6 ký tự";
        return;
    }
    if (form.MatKhau !== form.XacNhanMatKhau) {
        errorMessage.value = "Mật khẩu xác nhận không trùng khớp";
        return;
    }

    loading.value = true;
    try {
        await authStore.register({
            HoLot: form.HoLot.trim(),
            Ten: form.Ten.trim(),
            DienThoai: form.DienThoai.trim(),
            Email: form.Email.trim(),
            NgaySinh: form.NgaySinh || null,
            Phai: form.Phai,
            DiaChi: form.DiaChi.trim(),
            MatKhau: form.MatKhau,
        });
        router.push("/");
    } catch (error) {
        errorMessage.value = getErrorMessage(error, "Đăng ký tài khoản thất bại");
    } finally {
        loading.value = false;
    }
}
</script>

<template>
    <div class="container py-3 py-md-4">
        <div class="row justify-content-center">
            <div class="col-12 col-md-9 col-lg-7">
                <div class="lib-card p-4 p-md-5">
                    <div class="text-center mb-4">
                        <div
                            class="d-inline-flex align-items-center justify-content-center rounded-circle mb-2"
                            style="width: 48px; height: 48px; background-color: var(--lib-primary-soft); color: var(--lib-primary)"
                        >
                            <i class="bi bi-card-heading fs-4"></i>
                        </div>
                        <h1 class="h4 fw-bold mb-1">Đăng ký thẻ thư viện</h1>
                        <p class="text-secondary small mb-0">
                            Tạo tài khoản độc giả để đăng ký mượn sách trực tuyến và theo dõi lịch sử mượn trả
                        </p>
                    </div>

                    <div v-if="errorMessage" class="alert alert-danger py-2 small" role="alert">
                        <i class="bi bi-exclamation-circle me-1"></i>{{ errorMessage }}
                    </div>

                    <form @submit.prevent="handleSubmit" class="row g-3">
                        <div class="col-md-7">
                            <label class="form-label fw-medium small">Họ và tên lót <span class="text-danger">*</span></label>
                            <input
                                v-model="form.HoLot"
                                type="text"
                                class="form-control"
                                placeholder="Ví dụ: Nguyễn Văn"
                                required
                            />
                        </div>
                        <div class="col-md-5">
                            <label class="form-label fw-medium small">Tên <span class="text-danger">*</span></label>
                            <input
                                v-model="form.Ten"
                                type="text"
                                class="form-control"
                                placeholder="Ví dụ: An"
                                required
                            />
                        </div>

                        <div class="col-md-6">
                            <label class="form-label fw-medium small">Số điện thoại <span class="text-danger">*</span></label>
                            <input
                                v-model="form.DienThoai"
                                type="tel"
                                class="form-control"
                                placeholder="Dùng để đăng nhập (9-11 số)"
                                required
                            />
                        </div>
                        <div class="col-md-6">
                            <label class="form-label fw-medium small">Email liên hệ</label>
                            <input
                                v-model="form.Email"
                                type="email"
                                class="form-control"
                                placeholder="example@student.ctu.edu.vn"
                            />
                        </div>

                        <div class="col-md-6">
                            <label class="form-label fw-medium small">Ngày sinh</label>
                            <input v-model="form.NgaySinh" type="date" class="form-control" />
                        </div>
                        <div class="col-md-6">
                            <label class="form-label fw-medium small">Giới tính</label>
                            <select v-model="form.Phai" class="form-select">
                                <option value="Nam">Nam</option>
                                <option value="Nữ">Nữ</option>
                                <option value="Khác">Khác</option>
                            </select>
                        </div>

                        <div class="col-12">
                            <label class="form-label fw-medium small">Địa chỉ liên hệ</label>
                            <input
                                v-model="form.DiaChi"
                                type="text"
                                class="form-control"
                                placeholder="Số nhà, đường, quận/huyện, tỉnh/thành phố"
                            />
                        </div>

                        <div class="col-md-6">
                            <label class="form-label fw-medium small">Mật khẩu <span class="text-danger">*</span></label>
                            <div class="input-group">
                                <input
                                    v-model="form.MatKhau"
                                    :type="showPassword ? 'text' : 'password'"
                                    class="form-control"
                                    placeholder="Tối thiểu 6 ký tự"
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
                        <div class="col-md-6">
                            <label class="form-label fw-medium small">Xác nhận mật khẩu <span class="text-danger">*</span></label>
                            <input
                                v-model="form.XacNhanMatKhau"
                                :type="showPassword ? 'text' : 'password'"
                                class="form-control"
                                placeholder="Nhập lại mật khẩu"
                                required
                            />
                        </div>

                        <div class="col-12 pt-2">
                            <button type="submit" class="btn btn-lib-primary w-100 py-2" :disabled="loading">
                                <span v-if="loading" class="spinner-border spinner-border-sm me-2"></span>
                                {{ loading ? "Đang tạo thẻ..." : "Đăng ký thẻ thư viện" }}
                            </button>
                        </div>
                    </form>

                    <div class="text-center small mt-4 pt-3 border-top">
                        Đã có tài khoản độc giả?
                        <RouterLink to="/login" class="fw-semibold">Đăng nhập ngay</RouterLink>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
