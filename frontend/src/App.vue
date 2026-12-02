<script setup></script>

<template>
    <div class="min-vh-100 d-flex align-items-center justify-content-center p-4">
        <div class="lib-card p-4 p-md-5 text-center" style="max-width: 560px; width: 100%">
            <div
                class="d-inline-flex align-items-center justify-content-center rounded-circle mb-3"
                style="width: 56px; height: 56px; background-color: var(--lib-primary-soft); color: var(--lib-primary)"
            >
                <i class="bi bi-book-half fs-3"></i>
            </div>
            <h1 class="h4 fw-bold mb-2">Hệ thống Quản lý Mượn Sách Thư Viện</h1>
            <p class="text-secondary mb-4">
                Nền tảng tra cứu và đăng ký mượn sách trực tuyến (Học phần CT449 — MEVN Stack).
            </p>
            <div class="lib-card-warm p-3 text-start small mb-4">
                <div class="fw-semibold mb-2">Trạng thái khởi tạo Bước 3.1:</div>
                <div class="d-flex flex-column gap-1 text-secondary">
                    <span><i class="bi bi-check-circle-fill text-success me-2"></i>Vue 3 + Vite + Bootstrap 5.3</span>
                    <span><i class="bi bi-check-circle-fill text-success me-2"></i>Font chữ Be Vietnam Pro &amp; Bootstrap Icons</span>
                    <span><i class="bi bi-check-circle-fill text-success me-2"></i>Bảng màu thư viện tự nhiên &amp; hệ thống nhãn trạng thái</span>
                </div>
            </div>
            <div class="d-flex justify-content-center gap-2 flex-wrap">
                <span class="status-badge status-HoatDong">Thẻ hoạt động</span>
                <span class="status-badge status-ChoDuyet">Chờ duyệt</span>
                <span class="status-badge status-DangMuon">Đang mượn</span>
            </div>
        </div>
    </div>
</template>
