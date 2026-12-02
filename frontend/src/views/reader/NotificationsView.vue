<script setup>
import { computed, onMounted, ref } from "vue";
import { useRouter } from "vue-router";
import { useAuthStore } from "@/stores/auth.store";
import { adminService } from "@/services/admin.service";
import { getErrorMessage } from "@/services/api";
import { formatDateTime } from "@/utils/format";
import { resolveNotificationLink } from "@/utils/notification";

const router = useRouter();
const authStore = useAuthStore();

const notifications = ref([]);
const unreadCount = ref(0);
const activeTab = ref("all"); // 'all' | 'unread'
const loading = ref(true);
const errorMessage = ref("");

const visibleNotifications = computed(() => {
    if (activeTab.value === "unread") {
        return notifications.value.filter((item) => !item.DaDoc);
    }
    return notifications.value;
});

async function fetchNotifications() {
    loading.value = true;
    errorMessage.value = "";
    try {
        const data = await adminService.getNotifications({ limit: 50 });
        notifications.value = data.notifications || [];
        unreadCount.value = data.unreadCount || 0;
    } catch (error) {
        errorMessage.value = getErrorMessage(error, "Không thể tải danh sách thông báo");
    } finally {
        loading.value = false;
    }
}

async function handleMarkRead(item) {
    if (item.DaDoc) return;
    try {
        const data = await adminService.markNotificationRead(item._id);
        item.DaDoc = true;
        unreadCount.value = data.unreadCount ?? Math.max(0, unreadCount.value - 1);
    } catch (error) {
        alert(getErrorMessage(error, "Không thể cập nhật thông báo"));
    }
}

async function handleOpenNotification(item) {
    if (!item.DaDoc) {
        item.DaDoc = true;
        unreadCount.value = Math.max(0, unreadCount.value - 1);
        try {
            const data = await adminService.markNotificationRead(item._id);
            unreadCount.value = data.unreadCount ?? unreadCount.value;
        } catch {
            // Không chặn điều hướng nếu đánh dấu đã đọc lỗi tạm thời
        }
    }
    router.push(resolveNotificationLink(item, authStore.role));
}

async function handleMarkAllRead() {
    try {
        await adminService.markAllNotificationsRead();
        unreadCount.value = 0;
        notifications.value = notifications.value.map((n) => ({ ...n, DaDoc: true }));
    } catch (error) {
        alert(getErrorMessage(error, "Không thể đánh dấu tất cả đã đọc"));
    }
}

onMounted(fetchNotifications);
</script>

<template>
    <div class="container" style="max-width: 820px">
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4 pb-3 border-bottom">
            <div>
                <h1 class="h4 fw-bold mb-1" style="color: var(--lib-primary)">Thông báo của tôi</h1>
                <p class="text-secondary small mb-0">
                    Cập nhật trạng thái duyệt phiếu, hạn trả sách và thông báo từ thư viện ({{ unreadCount }} chưa đọc).
                </p>
            </div>
            <div class="d-flex gap-2">
                <button
                    type="button"
                    class="btn btn-sm"
                    :class="activeTab === 'all' ? 'btn-lib-primary' : 'btn-lib-outline'"
                    @click="activeTab = 'all'"
                >
                    Tất cả ({{ notifications.length }})
                </button>
                <button
                    type="button"
                    class="btn btn-sm"
                    :class="activeTab === 'unread' ? 'btn-lib-primary' : 'btn-lib-outline'"
                    @click="activeTab = 'unread'"
                >
                    Chưa đọc ({{ unreadCount }})
                </button>
                <button
                    v-if="unreadCount > 0"
                    type="button"
                    class="btn btn-sm btn-lib-outline"
                    @click="handleMarkAllRead"
                >
                    <i class="bi bi-check2-all me-1"></i>Đọc tất cả
                </button>
            </div>
        </div>

        <div style="min-height: 260px">
            <div v-if="loading" class="lib-card p-5 text-center text-secondary small">
                <div class="spinner-border spinner-border-sm me-2"></div>Đang tải thông báo...
            </div>

            <div v-else-if="errorMessage" class="lib-card p-4 text-center text-danger small">
                {{ errorMessage }}
            </div>

            <div v-else-if="!visibleNotifications.length" class="lib-card p-5 text-center text-secondary small">
                <i class="bi bi-bell-slash fs-1 d-block mb-2"></i>
                {{ activeTab === "unread" ? "Không có thông báo chưa đọc nào." : "Không có thông báo nào." }}
            </div>

            <div v-else class="d-flex flex-column gap-2">
                <div
                    v-for="item in visibleNotifications"
                    :key="item._id"
                    class="lib-card notification-item-clickable p-3 d-flex align-items-start justify-content-between gap-3"
                    :style="!item.DaDoc ? 'background-color: var(--lib-surface-warm); border-color: #e5d5bc' : ''"
                    role="button"
                    tabindex="0"
                    @click="handleOpenNotification(item)"
                    @keydown.enter="handleOpenNotification(item)"
                >
                    <div class="d-flex gap-3">
                        <span
                            class="mt-2 rounded-circle flex-shrink-0"
                            :style="{
                                width: '10px',
                                height: '10px',
                                backgroundColor: item.DaDoc ? '#d1d5db' : 'var(--lib-accent)',
                            }"
                        ></span>
                        <div>
                            <div class="fw-semibold mb-1">{{ item.TieuDe }}</div>
                            <p class="small text-secondary mb-1">{{ item.NoiDung }}</p>
                            <div class="d-flex align-items-center gap-3 text-secondary" style="font-size: 0.78rem">
                                <span>{{ formatDateTime(item.ThoiGian) }}</span>
                                <span class="fw-medium" style="color: var(--lib-primary)">
                                    Xem liên quan <i class="bi bi-arrow-right ms-1"></i>
                                </span>
                            </div>
                        </div>
                    </div>

                    <button
                        v-if="!item.DaDoc"
                        type="button"
                        class="btn btn-sm btn-lib-outline text-nowrap flex-shrink-0"
                        @click.stop="handleMarkRead(item)"
                    >
                        Đánh dấu đã đọc
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>
