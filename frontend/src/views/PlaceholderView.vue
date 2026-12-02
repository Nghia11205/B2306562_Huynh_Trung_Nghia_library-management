<script setup>
import { useRoute, RouterLink } from "vue-router";

const route = useRoute();
</script>

<template>
    <div class="container py-5">
        <div class="lib-card p-4 p-md-5 mx-auto" style="max-width: 640px">
            <span class="status-badge status-ChoNhan mb-3">Đang xây dựng giao diện</span>
            <h1 class="h4 fw-bold mb-2">{{ route.meta.title || "Trang hệ thống" }}</h1>
            <p class="text-secondary mb-4">
                Định tuyến và bảo vệ quyền truy cập cho đường dẫn
                <code>{{ route.fullPath }}</code> đã sẵn sàng. Giao diện chi tiết sẽ được hoàn thiện ở bước tiếp theo.
            </p>
            <RouterLink to="/" class="btn btn-lib-primary">
                <i class="bi bi-house-door me-2"></i>Về trang chủ
            </RouterLink>
        </div>
    </div>
</template>
