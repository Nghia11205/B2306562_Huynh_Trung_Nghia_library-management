<script setup>
import { onMounted, reactive, ref } from "vue";
import { bookService } from "@/services/book.service";
import { catalogService } from "@/services/catalog.service";
import { getErrorMessage } from "@/services/api";
import { formatCurrency, resolveImageUrl } from "@/utils/format";
import { normalizeBookCoverFile } from "@/utils/image";

const books = ref([]);
const publishers = ref([]);
const categories = ref([]);
const brokenImages = reactive({});
const pagination = ref({ page: 1, limit: 10, total: 0, totalPages: 1 });

const filters = reactive({
    search: "",
    maTheLoai: "",
    maNXB: "",
    inStock: "",
    page: 1,
});

const initialLoading = ref(true);
const refetching = ref(false);
const errorMessage = ref("");
const actionMessage = ref("");
const actionError = ref("");

// Modal thêm / sửa đầu sách
const modal = reactive({
    open: false,
    isEdit: false,
    editingCode: "",
    submitting: false,
    error: "",
    previewUrl: "",
    selectedFile: null,
});

const form = reactive({
    TenSach: "",
    TacGia: "",
    MaNXB: "",
    MaTheLoai: "",
    DonGia: 0,
    SoQuyen: 1,
    NamXuatBan: new Date().getFullYear(),
    MoTa: "",
});

async function loadOptions() {
    try {
        const [pubData, catData] = await Promise.all([
            catalogService.getPublishers(),
            catalogService.getCategories(),
        ]);
        publishers.value = pubData.publishers || [];
        categories.value = catData.categories || [];
    } catch {
        // Không chặn tải danh sách sách nếu danh mục lỗi tạm thời
    }
}

async function fetchBooks() {
    if (!initialLoading.value) {
        refetching.value = true;
    }
    errorMessage.value = "";
    try {
        const params = {
            page: filters.page,
            limit: 10,
            sort: "newest",
        };
        if (filters.search.trim()) params.search = filters.search.trim();
        if (filters.maTheLoai) params.maTheLoai = filters.maTheLoai;
        if (filters.maNXB) params.maNXB = filters.maNXB;
        if (filters.inStock) params.inStock = filters.inStock;

        const data = await bookService.getBooks(params);
        books.value = data.books || [];
        pagination.value = data.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 };
    } catch (error) {
        errorMessage.value = getErrorMessage(error, "Không thể tải danh sách đầu sách");
    } finally {
        initialLoading.value = false;
        refetching.value = false;
    }
}

function handleSearch() {
    filters.page = 1;
    fetchBooks();
}

function goToPage(p) {
    if (p < 1 || p > pagination.value.totalPages) return;
    filters.page = p;
    fetchBooks();
}

function openCreateModal() {
    modal.open = true;
    modal.isEdit = false;
    modal.editingCode = "";
    modal.error = "";
    modal.selectedFile = null;
    modal.previewUrl = "";

    form.TenSach = "";
    form.TacGia = "";
    form.MaNXB = publishers.value[0]?.MaNXB || "";
    form.MaTheLoai = categories.value[0]?.MaTheLoai || "";
    form.DonGia = 50000;
    form.SoQuyen = 5;
    form.NamXuatBan = new Date().getFullYear();
    form.MoTa = "";
}

function openEditModal(book) {
    modal.open = true;
    modal.isEdit = true;
    modal.editingCode = book.MaSach;
    modal.error = "";
    modal.selectedFile = null;
    modal.previewUrl = resolveImageUrl(book.HinhAnh);

    form.TenSach = book.TenSach || "";
    form.TacGia = book.TacGia || "";
    form.MaNXB = book.MaNXB || "";
    form.MaTheLoai = book.MaTheLoai || "";
    form.DonGia = book.DonGia ?? 0;
    form.SoQuyen = book.SoQuyen ?? 0;
    form.NamXuatBan = book.NamXuatBan ?? new Date().getFullYear();
    form.MoTa = book.MoTa || "";
}

function closeModal() {
    if (modal.previewUrl && modal.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(modal.previewUrl);
    }
    modal.open = false;
    modal.selectedFile = null;
    modal.previewUrl = "";
    modal.error = "";
}

async function handleFileChange(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    const processed = await normalizeBookCoverFile(file);
    if (modal.previewUrl && modal.previewUrl.startsWith("blob:")) {
        URL.revokeObjectURL(modal.previewUrl);
    }
    modal.selectedFile = processed;
    modal.previewUrl = URL.createObjectURL(processed);
}

async function handleSubmitBook() {
    modal.error = "";
    actionMessage.value = "";
    actionError.value = "";

    if (!form.TenSach.trim() || !form.TacGia.trim() || !form.MaNXB || !form.MaTheLoai) {
        modal.error = "Vui lòng nhập đầy đủ tên sách, tác giả, nhà xuất bản và thể loại";
        return;
    }

    const formData = new FormData();
    formData.append("TenSach", form.TenSach.trim());
    formData.append("TacGia", form.TacGia.trim());
    formData.append("MaNXB", form.MaNXB);
    formData.append("MaTheLoai", form.MaTheLoai);
    formData.append("DonGia", String(form.DonGia));
    formData.append("SoQuyen", String(form.SoQuyen));
    formData.append("NamXuatBan", String(form.NamXuatBan));
    formData.append("MoTa", form.MoTa.trim());

    if (modal.selectedFile) {
        formData.append("HinhAnh", modal.selectedFile);
    }

    modal.submitting = true;
    try {
        if (modal.isEdit) {
            await bookService.updateBook(modal.editingCode, formData);
            actionMessage.value = `Đã cập nhật đầu sách ${modal.editingCode}.`;
        } else {
            const res = await bookService.createBook(formData);
            actionMessage.value = `Đã thêm đầu sách mới ${res.book?.MaSach || ""}.`;
        }
        closeModal();
        await fetchBooks();
    } catch (error) {
        modal.error = getErrorMessage(error, "Không thể lưu thông tin đầu sách");
    } finally {
        modal.submitting = false;
    }
}

async function handleDeleteBook(book) {
    actionMessage.value = "";
    actionError.value = "";
    if (!window.confirm(`Bạn chắc chắn muốn xóa đầu sách "${book.TenSach}" (${book.MaSach})?`)) {
        return;
    }
    try {
        await bookService.deleteBook(book.MaSach);
        actionMessage.value = `Đã xóa đầu sách "${book.TenSach}".`;
        await fetchBooks();
    } catch (error) {
        actionError.value = getErrorMessage(error, "Không thể xóa đầu sách");
    }
}

onMounted(() => {
    loadOptions();
    fetchBooks();
});
</script>

<template>
    <div>
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
            <div>
                <h1 class="h4 fw-bold mb-1" style="color: var(--lib-primary)">Quản lý Kho sách</h1>
                <p class="text-secondary small mb-0">
                    Thêm mới, chỉnh sửa thông tin, tải ảnh bìa và kiểm kê số quyển tồn kho.
                </p>
            </div>
            <div class="d-flex gap-2">
                <button type="button" class="btn btn-sm btn-lib-outline" @click="fetchBooks">
                    <i class="bi bi-arrow-clockwise me-1"></i>Làm mới
                </button>
                <button type="button" class="btn btn-sm btn-lib-primary" @click="openCreateModal">
                    <i class="bi bi-plus-lg me-1"></i>Thêm đầu sách mới
                </button>
            </div>
        </div>

        <!-- Bộ lọc kho sách -->
        <div class="lib-card p-3 mb-3">
            <form class="row g-2 align-items-center" @submit.prevent="handleSearch">
                <div class="col-12 col-md-4">
                    <input
                        v-model="filters.search"
                        type="search"
                        class="form-control form-control-sm"
                        placeholder="Tìm tên sách, tác giả, mã sách..."
                    />
                </div>
                <div class="col-6 col-md-2">
                    <select v-model="filters.maTheLoai" class="form-select form-select-sm" @change="handleSearch">
                        <option value="">Tất cả thể loại</option>
                        <option v-for="cat in categories" :key="cat.MaTheLoai" :value="cat.MaTheLoai">
                            {{ cat.TenTheLoai }}
                        </option>
                    </select>
                </div>
                <div class="col-6 col-md-3">
                    <select v-model="filters.maNXB" class="form-select form-select-sm" @change="handleSearch">
                        <option value="">Tất cả nhà xuất bản</option>
                        <option v-for="pub in publishers" :key="pub.MaNXB" :value="pub.MaNXB">
                            {{ pub.TenNXB }}
                        </option>
                    </select>
                </div>
                <div class="col-6 col-md-2">
                    <select v-model="filters.inStock" class="form-select form-select-sm" @change="handleSearch">
                        <option value="">Mọi tồn kho</option>
                        <option value="true">Còn trong kho</option>
                        <option value="false">Hết sách</option>
                    </select>
                </div>
                <div class="col-6 col-md-1 d-grid">
                    <button type="submit" class="btn btn-sm btn-lib-primary">Lọc</button>
                </div>
            </form>
        </div>

        <div v-if="actionMessage" class="alert alert-success py-2 small mb-3">
            <i class="bi bi-check-circle-fill me-1"></i>{{ actionMessage }}
        </div>
        <div v-if="actionError" class="alert alert-danger py-2 small mb-3">
            <i class="bi bi-exclamation-triangle-fill me-1"></i>{{ actionError }}
        </div>

        <!-- Bảng đầu sách -->
        <div class="lib-card overflow-hidden">
            <div v-if="initialLoading" class="p-5 text-center text-secondary small">
                <div class="spinner-border spinner-border-sm me-2"></div>Đang tải danh sách sách...
            </div>

            <div v-else-if="errorMessage" class="p-4 text-center text-danger small">
                {{ errorMessage }}
            </div>

            <div
                v-else
                class="book-grid-wrap"
                :class="{ 'is-refetching': refetching }"
                style="min-height: 260px"
            >
                <div v-if="!books.length" class="p-5 text-center text-secondary small">
                    Không có đầu sách nào phù hợp.
                </div>

                <div v-else class="table-responsive">
                <table class="table lib-table">
                    <thead>
                        <tr>
                            <th>Bìa</th>
                            <th>Mã sách</th>
                            <th>Tên sách &amp; Tác giả</th>
                            <th>NXB &amp; Thể loại</th>
                            <th>Năm XB &amp; Giá</th>
                            <th>Tồn kho</th>
                            <th class="text-end">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-for="book in books" :key="book.MaSach">
                            <td>
                                <div
                                    class="rounded border overflow-hidden d-flex align-items-center justify-content-center"
                                    style="width: 44px; height: 58px; background-color: var(--lib-primary-soft)"
                                >
                                    <img
                                        v-if="resolveImageUrl(book.HinhAnh) && !brokenImages[book.MaSach]"
                                        :src="resolveImageUrl(book.HinhAnh)"
                                        :alt="book.TenSach"
                                        class="w-100 h-100 object-fit-cover"
                                        @error="brokenImages[book.MaSach] = true"
                                    />
                                    <i v-else class="bi bi-book text-secondary"></i>
                                </div>
                            </td>
                            <td><code>{{ book.MaSach }}</code></td>
                            <td>
                                <div class="fw-semibold">{{ book.TenSach }}</div>
                                <div class="small text-secondary">{{ book.TacGia }}</div>
                            </td>
                            <td class="small">
                                <div>{{ book.TenNXB || book.MaNXB }}</div>
                                <div class="text-secondary">{{ book.TenTheLoai || book.MaTheLoai }}</div>
                            </td>
                            <td class="small">
                                <div>{{ book.NamXuatBan }}</div>
                                <div class="fw-medium">{{ formatCurrency(book.DonGia) }}</div>
                            </td>
                            <td>
                                <span
                                    class="badge"
                                    :class="book.SoQuyen > 0 ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary'"
                                >
                                    {{ book.SoQuyen }} quyển
                                </span>
                                <div class="small text-secondary mt-1">Lượt mượn: {{ book.LuotMuon || 0 }}</div>
                            </td>
                            <td class="text-end text-nowrap">
                                <div class="d-inline-flex gap-1">
                                    <button
                                        type="button"
                                        class="btn btn-sm btn-lib-outline"
                                        @click="openEditModal(book)"
                                    >
                                        Sửa
                                    </button>
                                    <button
                                        type="button"
                                        class="btn btn-sm btn-outline-danger"
                                        @click="handleDeleteBook(book)"
                                    >
                                        Xóa
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <div
                v-if="pagination.totalPages > 1"
                class="p-3 border-top d-flex flex-wrap align-items-center justify-content-between gap-2 small"
            >
                <span class="text-secondary">
                    Trang {{ pagination.page }} / {{ pagination.totalPages }} (Tổng {{ pagination.total }} đầu sách)
                </span>
                <div class="d-flex gap-1">
                    <button
                        type="button"
                        class="btn btn-sm btn-lib-outline"
                        :disabled="pagination.page <= 1"
                        @click="goToPage(pagination.page - 1)"
                    >
                        Trước
                    </button>
                    <button
                        type="button"
                        class="btn btn-sm btn-lib-outline"
                        :disabled="pagination.page >= pagination.totalPages"
                        @click="goToPage(pagination.page + 1)"
                    >
                        Sau
                    </button>
                </div>
            </div>
            </div>
        </div>

        <!-- Modal Thêm / Sửa đầu sách -->
        <div
            v-if="modal.open"
            class="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
            style="background-color: rgba(15, 23, 42, 0.45); z-index: 1055"
            @click.self="closeModal"
        >
            <div class="lib-card p-4 w-100 overflow-auto" style="max-width: 680px; max-height: 92vh">
                <div class="d-flex align-items-center justify-content-between mb-3">
                    <h2 class="h5 fw-bold mb-0">
                        {{ modal.isEdit ? `Chỉnh sửa sách (${modal.editingCode})` : "Thêm đầu sách mới" }}
                    </h2>
                    <button type="button" class="btn-close" @click="closeModal"></button>
                </div>

                <div v-if="modal.error" class="alert alert-danger py-2 small">
                    {{ modal.error }}
                </div>

                <form @submit.prevent="handleSubmitBook" class="row g-3">
                    <div class="col-md-8">
                        <label class="form-label small fw-medium">Tên sách <span class="text-danger">*</span></label>
                        <input v-model="form.TenSach" type="text" class="form-control form-control-sm" required />
                    </div>
                    <div class="col-md-4">
                        <label class="form-label small fw-medium">Năm xuất bản <span class="text-danger">*</span></label>
                        <input v-model.number="form.NamXuatBan" type="number" min="1000" max="2100" class="form-control form-control-sm" required />
                    </div>

                    <div class="col-md-6">
                        <label class="form-label small fw-medium">Tác giả / Nguồn gốc <span class="text-danger">*</span></label>
                        <input v-model="form.TacGia" type="text" class="form-control form-control-sm" required />
                    </div>
                    <div class="col-md-3">
                        <label class="form-label small fw-medium">Đơn giá (VNĐ) <span class="text-danger">*</span></label>
                        <input v-model.number="form.DonGia" type="number" min="0" step="1000" class="form-control form-control-sm" required />
                    </div>
                    <div class="col-md-3">
                        <label class="form-label small fw-medium">Số quyển <span class="text-danger">*</span></label>
                        <input v-model.number="form.SoQuyen" type="number" min="0" class="form-control form-control-sm" required />
                    </div>

                    <div class="col-md-6">
                        <label class="form-label small fw-medium">Nhà xuất bản <span class="text-danger">*</span></label>
                        <select v-model="form.MaNXB" class="form-select form-select-sm" required>
                            <option v-for="pub in publishers" :key="pub.MaNXB" :value="pub.MaNXB">
                                {{ pub.TenNXB }} ({{ pub.MaNXB }})
                            </option>
                        </select>
                    </div>
                    <div class="col-md-6">
                        <label class="form-label small fw-medium">Thể loại <span class="text-danger">*</span></label>
                        <select v-model="form.MaTheLoai" class="form-select form-select-sm" required>
                            <option v-for="cat in categories" :key="cat.MaTheLoai" :value="cat.MaTheLoai">
                                {{ cat.TenTheLoai }} ({{ cat.MaTheLoai }})
                            </option>
                        </select>
                    </div>

                    <div class="col-12">
                        <label class="form-label small fw-medium">Ảnh bìa sách (JPG, PNG, WEBP — tối đa 5MB)</label>
                        <div class="d-flex align-items-center gap-3">
                            <div
                                class="rounded border overflow-hidden d-flex align-items-center justify-content-center flex-shrink-0"
                                style="width: 60px; height: 84px; background-color: var(--lib-surface-warm)"
                            >
                                <img
                                    v-if="modal.previewUrl"
                                    :src="modal.previewUrl"
                                    alt="Preview bìa"
                                    class="w-100 h-100 object-fit-cover"
                                />
                                <i v-else class="bi bi-image text-secondary fs-4"></i>
                            </div>
                            <div class="flex-grow-1">
                                <input
                                    type="file"
                                    accept="image/png,image/jpeg,image/webp,image/gif"
                                    class="form-control form-control-sm"
                                    @change="handleFileChange"
                                />
                                <div class="form-text small mb-0">
                                    Tự động cắt viền trắng thừa (nếu có) và tối ưu ảnh bìa trước khi lưu.
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="col-12">
                        <label class="form-label small fw-medium">Tóm tắt nội dung</label>
                        <textarea v-model="form.MoTa" rows="3" class="form-control form-control-sm"></textarea>
                    </div>

                    <div class="col-12 d-flex justify-content-end gap-2 pt-2 border-top">
                        <button type="button" class="btn btn-sm btn-lib-outline" @click="closeModal">
                            Hủy bỏ
                        </button>
                        <button type="submit" class="btn btn-sm btn-lib-primary" :disabled="modal.submitting">
                            <span v-if="modal.submitting" class="spinner-border spinner-border-sm me-1"></span>
                            {{ modal.isEdit ? "Lưu cập nhật" : "Lưu đầu sách mới" }}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    </div>
</template>
