<script setup>
import { computed, ref, watch } from "vue";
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

const imgBroken = ref(false);
watch(
    () => props.book.HinhAnh,
    () => {
        imgBroken.value = false;
    }
);

const coverUrl = computed(() => resolveImageUrl(props.book.HinhAnh));
const inCart = computed(() => cartStore.hasBook(props.book.MaSach));
const isOutOfStock = computed(() => (props.book.SoQuyen || 0) <= 0);
</script>

<template>
    <div class="lib-card book-card h-100 d-flex flex-column overflow-hidden">
        <RouterLink :to="`/books/${book.MaSach}`" class="book-cover-box text-decoration-none">
            <img
                v-if="coverUrl && !imgBroken"
                :src="coverUrl"
                :alt="book.TenSach"
                loading="lazy"
                @error="imgBroken = true"
            />
            <div v-else class="book-cover-placeholder">
                <i class="bi bi-book fs-1 opacity-75"></i>
                <div
                    class="fw-semibold small px-3"
                    style="display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden"
                >
                    {{ book.TenSach }}
                </div>
                <span class="text-secondary" style="font-size: 0.75rem">{{ book.MaSach }}</span>
            </div>

            <span
                class="position-absolute top-0 end-0 m-2 badge shadow-sm"
                :class="isOutOfStock ? 'bg-secondary' : 'bg-success'"
            >
                {{ isOutOfStock ? "Tạm hết" : `Còn ${book.SoQuyen} quyển` }}
            </span>
        </RouterLink>

        <div class="p-3 d-flex flex-column flex-grow-1">
            <div class="d-flex align-items-center justify-content-between gap-2 mb-2">
                <span
                    class="badge fw-medium text-truncate"
                    style="background-color: var(--lib-primary-soft); color: var(--lib-primary); max-width: 72%"
                >
                    {{ book.TenTheLoai || "Chưa phân loại" }}
                </span>
                <span class="small text-nowrap text-secondary">
                    <i class="bi bi-star-fill text-warning me-1"></i>
                    {{ book.SoLuotDanhGia > 0 ? book.DiemTrungBinh : "Mới" }}
                </span>
            </div>

            <RouterLink
                :to="`/books/${book.MaSach}`"
                class="fw-bold text-dark mb-2 text-decoration-none"
                style="display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; min-height: 2.8rem; font-size: 1rem"
            >
                {{ book.TenSach }}
            </RouterLink>

            <div class="small text-secondary d-flex flex-column gap-1 mb-3">
                <div class="text-truncate" :title="book.TacGia">
                    <i class="bi bi-pen me-2"></i>{{ book.TacGia }}
                </div>
                <div class="text-truncate" :title="book.TenNXB || book.MaNXB">
                    <i class="bi bi-building me-2"></i>{{ book.TenNXB || book.MaNXB }}
                </div>
            </div>

            <!-- Chân thẻ 2 tầng thoáng rộng cho bố cục 3 cột -->
            <div class="mt-auto pt-2 border-top">
                <div class="d-flex align-items-center justify-content-between small mb-2">
                    <span class="fw-bold" style="color: var(--lib-primary); font-size: 0.95rem">
                        {{ formatCurrency(book.DonGia) }}
                    </span>
                    <span class="text-secondary">
                        XB {{ book.NamXuatBan }} • {{ book.LuotMuon || 0 }} lượt mượn
                    </span>
                </div>

                <div class="d-flex gap-2">
                    <RouterLink
                        :to="`/books/${book.MaSach}`"
                        class="btn btn-sm btn-lib-outline flex-fill text-nowrap py-2"
                    >
                        <i class="bi bi-eye me-1"></i>Chi tiết
                    </RouterLink>

                    <button
                        v-if="!authStore.isStaff"
                        type="button"
                        class="btn btn-sm flex-fill text-nowrap py-2"
                        :class="inCart ? 'btn-outline-secondary' : 'btn-lib-accent'"
                        :disabled="isOutOfStock || inCart"
                        @click="emit('add-to-cart', book)"
                    >
                        <i :class="inCart ? 'bi bi-check2-circle' : 'bi bi-bag-plus'" class="me-1"></i>
                        {{ isOutOfStock ? "Hết sách" : inCart ? "Đã chọn" : "Mượn sách" }}
                    </button>
                </div>
            </div>
        </div>
    </div>
</template>
