<script setup>
import { computed } from "vue";
import { RouterLink } from "vue-router";
import { useAuthStore } from "@/stores/auth.store";
import { useCartStore } from "@/stores/cart.store";
import { formatCurrency, resolveImageUrl } from "@/utils/format";

const props = defineProps({
    book: {
        type: Object,
        required: true,
    },
});

const emit = defineEmits(["add-to-cart"]);

const authStore = useAuthStore();
const cartStore = useCartStore();

const coverUrl = computed(() => resolveImageUrl(props.book.HinhAnh));
const inCart = computed(() => cartStore.hasBook(props.book.MaSach));
const isOutOfStock = computed(() => (props.book.SoQuyen || 0) <= 0);
</script>

<template>
    <div class="lib-card h-100 d-flex flex-column overflow-hidden">
        <RouterLink :to="`/books/${book.MaSach}`" class="book-cover-box text-decoration-none">
            <img v-if="coverUrl" :src="coverUrl" :alt="book.TenSach" />
            <div v-else class="book-cover-placeholder">
                <i class="bi bi-book fs-1 opacity-75"></i>
                <div class="fw-semibold small px-2" style="display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden">
                    {{ book.TenSach }}
                </div>
                <span class="text-secondary" style="font-size: 0.75rem">{{ book.MaSach }}</span>
            </div>

            <span
                class="position-absolute top-0 end-0 m-2 badge"
                :class="isOutOfStock ? 'bg-secondary' : 'bg-success'"
            >
                {{ isOutOfStock ? "Tạm hết" : `Còn ${book.SoQuyen} quyển` }}
            </span>
        </RouterLink>

        <div class="p-3 d-flex flex-column flex-grow-1">
            <div class="d-flex align-items-center justify-content-between gap-2 mb-1">
                <span class="small fw-medium text-truncate" style="color: var(--lib-primary)">
                    {{ book.TenTheLoai || "Chưa phân loại" }}
                </span>
                <span v-if="book.SoLuotDanhGia > 0" class="small text-nowrap text-secondary">
                    <i class="bi bi-star-fill text-warning me-1"></i>{{ book.DiemTrungBinh }}
                </span>
            </div>

            <RouterLink
                :to="`/books/${book.MaSach}`"
                class="fw-semibold text-dark mb-1 text-decoration-none"
                style="display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 2.75rem"
            >
                {{ book.TenSach }}
            </RouterLink>

            <div class="small text-secondary text-truncate mb-1">
                <i class="bi bi-pen me-1"></i>{{ book.TacGia }}
            </div>
            <div class="small text-secondary text-truncate mb-3">
                <i class="bi bi-building me-1"></i>{{ book.TenNXB || book.MaNXB }}
            </div>

            <div class="mt-auto pt-2 border-top d-flex align-items-center justify-content-between gap-2">
                <span class="small fw-semibold" style="color: var(--lib-text-muted)">
                    {{ formatCurrency(book.DonGia) }}
                </span>
                <div class="d-flex gap-1">
                    <RouterLink :to="`/books/${book.MaSach}`" class="btn btn-sm btn-lib-outline">
                        Chi tiết
                    </RouterLink>
                    <button
                        v-if="!authStore.isStaff"
                        type="button"
                        class="btn btn-sm"
                        :class="inCart ? 'btn-outline-secondary' : 'btn-lib-accent'"
                        :disabled="isOutOfStock || inCart"
                        @click="emit('add-to-cart', book)"
                    >
                        <i :class="inCart ? 'bi bi-check2' : 'bi bi-bag-plus'"></i>
                        <span class="ms-1">{{ inCart ? "Đã chọn" : "Mượn" }}</span>
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>
