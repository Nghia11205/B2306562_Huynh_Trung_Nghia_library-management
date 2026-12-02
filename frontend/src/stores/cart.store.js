import { computed, ref } from "vue";
import { defineStore } from "pinia";

const CART_KEY = "ct449_borrow_cart";
const MAX_CART_ITEMS = 3;

function readStoredCart() {
    try {
        const raw = localStorage.getItem(CART_KEY);
        const parsed = raw ? JSON.parse(raw) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

export const useCartStore = defineStore("cart", () => {
    const items = ref(readStoredCart());

    const count = computed(() => items.value.length);
    const isFull = computed(() => items.value.length >= MAX_CART_ITEMS);

    function persist() {
        localStorage.setItem(CART_KEY, JSON.stringify(items.value));
    }

    function hasBook(maSach) {
        return items.value.some((item) => item.MaSach === maSach);
    }

    // Mỗi cuốn chỉ thêm 1 lần, tổng tối đa 3 đầu sách trong giỏ mượn
    function addBook(book) {
        if (!book || !book.MaSach) {
            return { ok: false, message: "Thông tin sách không hợp lệ" };
        }
        if ((book.SoQuyen || 0) <= 0) {
            return { ok: false, message: "Sách này hiện đã hết trong kho" };
        }
        if (hasBook(book.MaSach)) {
            return { ok: false, message: "Sách này đã có trong giỏ mượn của bạn" };
        }
        if (items.value.length >= MAX_CART_ITEMS) {
            return {
                ok: false,
                message: `Giỏ mượn tối đa ${MAX_CART_ITEMS} quyển sách mỗi lần`,
            };
        }

        items.value.push({
            MaSach: book.MaSach,
            TenSach: book.TenSach,
            TacGia: book.TacGia,
            TenNXB: book.TenNXB || "",
            HinhAnh: book.HinhAnh || "",
            SoQuyen: book.SoQuyen,
            DonGia: book.DonGia,
        });
        persist();
        return { ok: true, message: `Đã thêm "${book.TenSach}" vào giỏ mượn` };
    }

    function removeBook(maSach) {
        items.value = items.value.filter((item) => item.MaSach !== maSach);
        persist();
    }

    function clear() {
        items.value = [];
        persist();
    }

    return {
        items,
        count,
        isFull,
        maxItems: MAX_CART_ITEMS,
        hasBook,
        addBook,
        removeBook,
        clear,
    };
});
