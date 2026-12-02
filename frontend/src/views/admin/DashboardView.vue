<script setup>
import { computed, onMounted, ref } from "vue";
import { RouterLink } from "vue-router";
import {
    Chart as ChartJS,
    Title,
    Tooltip,
    Legend,
    BarElement,
    ArcElement,
    CategoryScale,
    LinearScale,
} from "chart.js";
import { Bar, Doughnut } from "vue-chartjs";
import { adminService } from "@/services/admin.service";
import { getErrorMessage } from "@/services/api";
import { formatCurrency, getStatusLabel } from "@/utils/format";

ChartJS.register(Title, Tooltip, Legend, BarElement, ArcElement, CategoryScale, LinearScale);

const months = ref(6);
const initialLoading = ref(true);
const refetching = ref(false);
const errorMessage = ref("");
const stats = ref({
    summary: {
        tongDauSach: 0,
        tongSoQuyenTonKho: 0,
        tongDocGia: 0,
        docGiaDanhSachDen: 0,
        phieuChoDuyet: 0,
        phieuChoNhan: 0,
        phieuDangMuon: 0,
        phieuQuaHan: 0,
        tongTienPhat: 0,
    },
    monthlyBorrows: [],
    topBooks: [],
    statusDistribution: {},
    categoryDistribution: [],
});

const CATEGORY_COLORS = ["#1F4E5F", "#2D6A7E", "#C87D28", "#4B8B7B", "#8D6E63", "#64748B"];

const monthlyChartData = computed(() => ({
    labels: (stats.value.monthlyBorrows || []).map((item) => item.label),
    datasets: [
        {
            label: "Số lượt mượn",
            backgroundColor: "#1F4E5F",
            borderRadius: 6,
            data: (stats.value.monthlyBorrows || []).map((item) => item.count),
        },
    ],
}));

const monthlyChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: { display: false },
    },
    scales: {
        y: {
            beginAtZero: true,
            ticks: { precision: 0 },
        },
    },
};

const categoryChartData = computed(() => ({
    labels: (stats.value.categoryDistribution || []).map((item) => item.TenTheLoai),
    datasets: [
        {
            backgroundColor: CATEGORY_COLORS,
            borderWidth: 1,
            borderColor: "#ffffff",
            data: (stats.value.categoryDistribution || []).map((item) => item.count),
        },
    ],
}));

const categoryChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
        legend: {
            position: "bottom",
            labels: {
                boxWidth: 12,
                padding: 14,
            },
        },
    },
};

const statusItems = computed(() => {
    const dist = stats.value.statusDistribution || {};
    return ["ChoDuyet", "ChoNhan", "DangMuon", "DaTra", "TuChoi", "DaHuy", "MatSach"].map(
        (key) => ({
            key,
            label: getStatusLabel(key),
            count: dist[key] || 0,
        })
    );
});

async function fetchOverview() {
    if (!initialLoading.value) {
        refetching.value = true;
    }
    errorMessage.value = "";
    try {
        const data = await adminService.getOverviewStats({ months: months.value });
        stats.value = data;
    } catch (error) {
        errorMessage.value = getErrorMessage(error, "Không thể tải số liệu thống kê");
    } finally {
        initialLoading.value = false;
        refetching.value = false;
    }
}

onMounted(fetchOverview);
</script>

<template>
    <div>
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-4">
            <div>
                <h1 class="h4 fw-bold mb-1" style="color: var(--lib-primary)">Tổng quan Thư viện</h1>
                <p class="text-secondary small mb-0">
                    Số liệu kho sách, lưu thông phiếu mượn và biểu đồ thống kê hoạt động.
                </p>
            </div>
            <div class="d-flex align-items-center gap-2">
                <select v-model="months" class="form-select form-select-sm" style="width: auto" @change="fetchOverview">
                    <option :value="6">6 tháng gần nhất</option>
                    <option :value="12">12 tháng gần nhất</option>
                </select>
                <button type="button" class="btn btn-sm btn-lib-outline" @click="fetchOverview">
                    <i class="bi bi-arrow-clockwise me-1"></i>Làm mới
                </button>
            </div>
        </div>

        <div v-if="initialLoading" class="lib-card p-5 text-center text-secondary small">
            <div class="spinner-border spinner-border-sm me-2"></div>Đang tổng hợp số liệu thống kê...
        </div>

        <div v-else-if="errorMessage" class="lib-card p-4 text-center">
            <div class="text-danger small mb-2">{{ errorMessage }}</div>
            <button type="button" class="btn btn-sm btn-lib-primary" @click="fetchOverview">Thử lại</button>
        </div>

        <div v-else class="book-grid-wrap" :class="{ 'is-refetching': refetching }">
            <!-- 4 Thẻ chỉ số tổng quan -->
            <div class="row g-3 mb-4">
                <div class="col-12 col-sm-6 col-xl-3">
                    <div class="lib-card p-3 h-100">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="small text-secondary fw-medium">Đầu sách &amp; Tồn kho</span>
                            <i class="bi bi-journals fs-5" style="color: var(--lib-primary)"></i>
                        </div>
                        <div class="h3 fw-bold mb-1">{{ stats.summary.tongDauSach }}</div>
                        <div class="small text-secondary">
                            Tổng số quyển hiện còn: <strong>{{ stats.summary.tongSoQuyenTonKho }}</strong>
                        </div>
                    </div>
                </div>

                <div class="col-12 col-sm-6 col-xl-3">
                    <div class="lib-card p-3 h-100">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="small text-secondary fw-medium">Phiếu chờ xử lý</span>
                            <i class="bi bi-hourglass-split fs-5" style="color: var(--lib-accent)"></i>
                        </div>
                        <div class="h3 fw-bold mb-1">{{ stats.summary.phieuChoDuyet }}</div>
                        <div class="small text-secondary">
                            Chờ nhận tại quầy: <strong>{{ stats.summary.phieuChoNhan }}</strong>
                        </div>
                    </div>
                </div>

                <div class="col-12 col-sm-6 col-xl-3">
                    <div class="lib-card p-3 h-100">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="small text-secondary fw-medium">Đang mượn &amp; Quá hạn</span>
                            <i class="bi bi-book-half fs-5 text-primary"></i>
                        </div>
                        <div class="h3 fw-bold mb-1">{{ stats.summary.phieuDangMuon }}</div>
                        <div class="small" :class="stats.summary.phieuQuaHan > 0 ? 'text-danger fw-semibold' : 'text-secondary'">
                            Đang quá hạn trả: <strong>{{ stats.summary.phieuQuaHan }}</strong>
                        </div>
                    </div>
                </div>

                <div class="col-12 col-sm-6 col-xl-3">
                    <div class="lib-card p-3 h-100">
                        <div class="d-flex align-items-center justify-content-between mb-2">
                            <span class="small text-secondary fw-medium">Độc giả &amp; Phí phạt</span>
                            <i class="bi bi-people fs-5 text-success"></i>
                        </div>
                        <div class="h3 fw-bold mb-1">{{ stats.summary.tongDocGia }}</div>
                        <div class="small text-secondary">
                            Danh sách đen: <strong>{{ stats.summary.docGiaDanhSachDen }}</strong> • Phạt:
                            <strong>{{ formatCurrency(stats.summary.tongTienPhat) }}</strong>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 2 Biểu đồ Chart.js -->
            <div class="row g-4 mb-4">
                <div class="col-12 col-lg-8">
                    <div class="lib-card p-3 p-md-4 h-100">
                        <h2 class="h6 fw-bold mb-3">Lượt mượn sách theo tháng</h2>
                        <div style="height: 290px">
                            <Bar :data="monthlyChartData" :options="monthlyChartOptions" />
                        </div>
                    </div>
                </div>

                <div class="col-12 col-lg-4">
                    <div class="lib-card p-3 p-md-4 h-100">
                        <h2 class="h6 fw-bold mb-3">Đầu sách theo Thể loại</h2>
                        <div style="height: 290px">
                            <Doughnut :data="categoryChartData" :options="categoryChartOptions" />
                        </div>
                    </div>
                </div>
            </div>

            <!-- Top 5 sách & Phân bố trạng thái phiếu -->
            <div class="row g-4">
                <div class="col-12 col-lg-7">
                    <div class="lib-card overflow-hidden h-100">
                        <div class="px-3 py-3 border-bottom d-flex align-items-center justify-content-between">
                            <h2 class="h6 fw-bold mb-0">Top 5 sách mượn nhiều nhất</h2>
                            <RouterLink to="/admin/books" class="small">Xem kho sách</RouterLink>
                        </div>
                        <div class="table-responsive">
                            <table class="table lib-table">
                                <thead>
                                    <tr>
                                        <th>Mã sách</th>
                                        <th>Tên đầu sách</th>
                                        <th>Tồn kho</th>
                                        <th class="text-end">Lượt mượn</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    <tr v-for="book in stats.topBooks" :key="book.MaSach">
                                        <td><code>{{ book.MaSach }}</code></td>
                                        <td>
                                            <div class="fw-medium">{{ book.TenSach }}</div>
                                            <div class="small text-secondary">{{ book.TacGia }}</div>
                                        </td>
                                        <td>{{ book.SoQuyen }}</td>
                                        <td class="text-end fw-bold" style="color: var(--lib-primary)">
                                            {{ book.LuotMuon || 0 }}
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>

                <div class="col-12 col-lg-5">
                    <div class="lib-card p-3 p-md-4 h-100">
                        <div class="d-flex align-items-center justify-content-between mb-3">
                            <h2 class="h6 fw-bold mb-0">Phân bố trạng thái phiếu</h2>
                            <RouterLink to="/admin/borrows" class="small">Xử lý phiếu</RouterLink>
                        </div>
                        <div class="d-flex flex-column gap-2">
                            <div
                                v-for="item in statusItems"
                                :key="item.key"
                                class="d-flex align-items-center justify-content-between py-2 border-bottom small"
                            >
                                <span class="status-badge" :class="`status-${item.key}`">
                                    {{ item.label }}
                                </span>
                                <strong class="fs-6">{{ item.count }}</strong>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
</template>
