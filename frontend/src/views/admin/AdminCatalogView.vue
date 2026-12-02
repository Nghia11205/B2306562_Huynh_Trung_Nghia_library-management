<script setup>
import { onMounted, reactive, ref } from "vue";
import { catalogService } from "@/services/catalog.service";
import { getErrorMessage } from "@/services/api";

const activeTab = ref("publishers"); // "publishers" | "categories"
const publishers = ref([]);
const categories = ref([]);
const search = ref("");
const initialLoading = ref(true);
const refetching = ref(false);
const errorMessage = ref("");
const actionMessage = ref("");
const actionError = ref("");

const modal = reactive({
    open: false,
    kind: "publisher", // "publisher" | "category"
    isEdit: false,
    code: "",
    name: "",
    extra: "", // DiaChi (NXB) hoặc MoTa (TheLoai)
    submitting: false,
    error: "",
});

async function loadData() {
    if (!initialLoading.value) {
        refetching.value = true;
    }
    errorMessage.value = "";
    try {
        const params = search.value.trim() ? { search: search.value.trim() } : {};
        const [pubData, catData] = await Promise.all([
            catalogService.getPublishers(params),
            catalogService.getCategories(params),
        ]);
        publishers.value = pubData.publishers || [];
        categories.value = catData.categories || [];
    } catch (error) {
        errorMessage.value = getErrorMessage(error, "Không thể tải danh mục");
    } finally {
        initialLoading.value = false;
        refetching.value = false;
    }
}

function openCreate(kind) {
    modal.open = true;
    modal.kind = kind;
    modal.isEdit = false;
    modal.code = "";
    modal.name = "";
    modal.extra = "";
    modal.error = "";
}

function openEdit(kind, item) {
    modal.open = true;
    modal.kind = kind;
    modal.isEdit = true;
    modal.error = "";
    if (kind === "publisher") {
        modal.code = item.MaNXB;
        modal.name = item.TenNXB || "";
        modal.extra = item.DiaChi || "";
    } else {
        modal.code = item.MaTheLoai;
        modal.name = item.TenTheLoai || "";
        modal.extra = item.MoTa || "";
    }
}

function closeModal() {
    modal.open = false;
    modal.error = "";
}

async function handleSubmit() {
    modal.error = "";
    actionMessage.value = "";
    actionError.value = "";

    const name = modal.name.trim();
    const extra = modal.extra.trim();

    if (!name) {
        modal.error = modal.kind === "publisher" ? "Vui lòng nhập tên nhà xuất bản" : "Vui lòng nhập tên thể loại";
        return;
    }
    if (modal.kind === "publisher" && !extra) {
        modal.error = "Vui lòng nhập địa chỉ nhà xuất bản";
        return;
    }

    modal.submitting = true;
    try {
        if (modal.kind === "publisher") {
            const payload = { TenNXB: name, DiaChi: extra };
            if (modal.isEdit) {
                await catalogService.updatePublisher(modal.code, payload);
                actionMessage.value = `Đã cập nhật nhà xuất bản ${modal.code}.`;
            } else {
                const res = await catalogService.createPublisher(payload);
                actionMessage.value = `Đã thêm nhà xuất bản ${res.publisher?.MaNXB || ""}.`;
            }
        } else {
            const payload = { TenTheLoai: name, MoTa: extra };
            if (modal.isEdit) {
                await catalogService.updateCategory(modal.code, payload);
                actionMessage.value = `Đã cập nhật thể loại ${modal.code}.`;
            } else {
                const res = await catalogService.createCategory(payload);
                actionMessage.value = `Đã thêm thể loại ${res.category?.MaTheLoai || ""}.`;
            }
        }

        closeModal();
        await loadData();
    } catch (error) {
        modal.error = getErrorMessage(error, "Không thể lưu dữ liệu");
    } finally {
        modal.submitting = false;
    }
}

async function handleDelete(kind, item) {
    actionMessage.value = "";
    actionError.value = "";
    const label = kind === "publisher" ? `${item.TenNXB} (${item.MaNXB})` : `${item.TenTheLoai} (${item.MaTheLoai})`;
    if (!window.confirm(`Bạn chắc chắn muốn xóa ${label}?`)) return;

    try {
        if (kind === "publisher") {
            await catalogService.deletePublisher(item.MaNXB);
            actionMessage.value = `Đã xóa nhà xuất bản ${item.MaNXB}.`;
        } else {
            await catalogService.deleteCategory(item.MaTheLoai);
            actionMessage.value = `Đã xóa thể loại ${item.MaTheLoai}.`;
        }
        await loadData();
    } catch (error) {
        actionError.value = getErrorMessage(error, "Không thể xóa mục này");
    }
}

onMounted(loadData);
</script>

<template>
    <div>
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
            <div>
                <h1 class="h4 fw-bold mb-1" style="color: var(--lib-primary)">
                    Quản lý Nhà xuất bản &amp; Thể loại
                </h1>
                <p class="text-secondary small mb-0">
                    Thêm, sửa, xóa danh mục nhà xuất bản và thể loại sách (chỉ xóa khi không còn đầu sách tham chiếu).
                </p>
            </div>
            <button
                type="button"
                class="btn btn-sm btn-lib-primary"
                @click="openCreate(activeTab === 'publishers' ? 'publisher' : 'category')"
            >
                <i class="bi bi-plus-lg me-1"></i>
                {{ activeTab === "publishers" ? "Thêm nhà xuất bản" : "Thêm thể loại" }}
            </button>
        </div>

        <!-- Tabs + Tìm kiếm -->
        <div class="lib-card p-3 mb-3 d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div class="d-flex gap-2">
                <button
                    type="button"
                    class="btn btn-sm"
                    :class="activeTab === 'publishers' ? 'btn-lib-primary' : 'btn-lib-outline'"
                    @click="activeTab = 'publishers'"
                >
                    Nhà xuất bản ({{ publishers.length }})
                </button>
                <button
                    type="button"
                    class="btn btn-sm"
                    :class="activeTab === 'categories' ? 'btn-lib-primary' : 'btn-lib-outline'"
                    @click="activeTab = 'categories'"
                >
                    Thể loại ({{ categories.length }})
                </button>
            </div>

            <form class="d-flex gap-2" @submit.prevent="loadData">
                <input
                    v-model="search"
                    type="search"
                    class="form-control form-control-sm"
                    placeholder="Tìm theo mã, tên..."
                    style="min-width: 220px"
                />
                <button type="submit" class="btn btn-sm btn-lib-outline">Tìm</button>
            </form>
        </div>

        <div v-if="actionMessage" class="alert alert-success py-2 small mb-3">
            <i class="bi bi-check-circle-fill me-1"></i>{{ actionMessage }}
        </div>
        <div v-if="actionError" class="alert alert-danger py-2 small mb-3">
            <i class="bi bi-exclamation-triangle-fill me-1"></i>{{ actionError }}
        </div>

        <div class="lib-card overflow-hidden">
            <div v-if="initialLoading" class="p-5 text-center text-secondary small">
                <div class="spinner-border spinner-border-sm me-2"></div>Đang tải danh mục...
            </div>

            <div v-else-if="errorMessage" class="p-4 text-center text-danger small">
                {{ errorMessage }}
            </div>

            <div
                v-else
                class="book-grid-wrap"
                :class="{ 'is-refetching': refetching }"
                style="min-height: 240px"
            >
                <!-- Bảng Nhà xuất bản -->
                <div v-if="activeTab === 'publishers'" class="table-responsive">
                <table class="table lib-table">
                    <thead>
                        <tr>
                            <th>Mã NXB</th>
                            <th>Tên nhà xuất bản</th>
                            <th>Địa chỉ trụ sở</th>
                            <th>Số đầu sách</th>
                            <th class="text-end">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-if="!publishers.length">
                            <td colspan="5" class="text-center text-secondary py-4">Chưa có nhà xuất bản nào.</td>
                        </tr>
                        <tr v-for="pub in publishers" :key="pub.MaNXB">
                            <td><code>{{ pub.MaNXB }}</code></td>
                            <td class="fw-semibold">{{ pub.TenNXB }}</td>
                            <td class="small text-secondary">{{ pub.DiaChi }}</td>
                            <td>
                                <span class="badge bg-light text-dark border">{{ pub.SoDauSach }} đầu sách</span>
                            </td>
                            <td class="text-end text-nowrap">
                                <div class="d-inline-flex gap-1">
                                    <button type="button" class="btn btn-sm btn-lib-outline" @click="openEdit('publisher', pub)">
                                        Sửa
                                    </button>
                                    <button type="button" class="btn btn-sm btn-outline-danger" @click="handleDelete('publisher', pub)">
                                        Xóa
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
            </div>

            <!-- Bảng Thể loại -->
            <div v-else class="table-responsive">
                <table class="table lib-table">
                    <thead>
                        <tr>
                            <th>Mã thể loại</th>
                            <th>Tên thể loại</th>
                            <th>Mô tả</th>
                            <th>Số đầu sách</th>
                            <th class="text-end">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody>
                        <tr v-if="!categories.length">
                            <td colspan="5" class="text-center text-secondary py-4">Chưa có thể loại nào.</td>
                        </tr>
                        <tr v-for="cat in categories" :key="cat.MaTheLoai">
                            <td><code>{{ cat.MaTheLoai }}</code></td>
                            <td class="fw-semibold">{{ cat.TenTheLoai }}</td>
                            <td class="small text-secondary">{{ cat.MoTa || "—" }}</td>
                            <td>
                                <span class="badge bg-light text-dark border">{{ cat.SoDauSach }} đầu sách</span>
                            </td>
                            <td class="text-end text-nowrap">
                                <div class="d-inline-flex gap-1">
                                    <button type="button" class="btn btn-sm btn-lib-outline" @click="openEdit('category', cat)">
                                        Sửa
                                    </button>
                                    <button type="button" class="btn btn-sm btn-outline-danger" @click="handleDelete('category', cat)">
                                        Xóa
                                    </button>
                                </div>
                            </td>
                        </tr>
                    </tbody>
                </table>
                </div>
            </div>
        </div>

        <!-- Modal Thêm / Sửa NXB hoặc Thể loại -->
        <div
            v-if="modal.open"
            class="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center p-3"
            style="background-color: rgba(15, 23, 42, 0.45); z-index: 1055"
            @click.self="closeModal"
        >
            <div class="lib-card p-4 w-100" style="max-width: 480px">
                <div class="d-flex align-items-center justify-content-between mb-3">
                    <h2 class="h5 fw-bold mb-0">
                        <template v-if="modal.kind === 'publisher'">
                            {{ modal.isEdit ? `Cập nhật NXB (${modal.code})` : "Thêm Nhà xuất bản mới" }}
                        </template>
                        <template v-else>
                            {{ modal.isEdit ? `Cập nhật Thể loại (${modal.code})` : "Thêm Thể loại mới" }}
                        </template>
                    </h2>
                    <button type="button" class="btn-close" @click="closeModal"></button>
                </div>

                <div v-if="modal.error" class="alert alert-danger py-2 small">
                    {{ modal.error }}
                </div>

                <form @submit.prevent="handleSubmit" class="d-flex flex-column gap-3">
                    <div>
                        <label class="form-label small fw-medium">
                            {{ modal.kind === "publisher" ? "Tên nhà xuất bản *" : "Tên thể loại *" }}
                        </label>
                        <input v-model="modal.name" type="text" class="form-control form-control-sm" required />
                    </div>

                    <div>
                        <label class="form-label small fw-medium">
                            {{ modal.kind === "publisher" ? "Địa chỉ trụ sở *" : "Mô tả thể loại" }}
                        </label>
                        <textarea
                            v-model="modal.extra"
                            rows="3"
                            class="form-control form-control-sm"
                            :required="modal.kind === 'publisher'"
                        ></textarea>
                    </div>

                    <div class="d-flex justify-content-end gap-2 pt-2 border-top">
                        <button type="button" class="btn btn-sm btn-lib-outline" @click="closeModal">
                            Hủy bỏ
                        </button>
                        <button type="submit" class="btn btn-sm btn-lib-primary" :disabled="modal.submitting">
                            <span v-if="modal.submitting" class="spinner-border spinner-border-sm me-1"></span>
                            {{ modal.isEdit ? "Lưu cập nhật" : "Thêm mới" }}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    </div>
</template>
