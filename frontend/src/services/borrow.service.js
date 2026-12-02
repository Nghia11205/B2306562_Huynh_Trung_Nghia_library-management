import api from "./api";

export const borrowService = {
    async createBorrows(maSachList, ghiChu = "") {
        const { data } = await api.post("/borrows", {
            MaSach: maSachList,
            GhiChu: ghiChu,
        });
        return data;
    },
    async getMyBorrows(params = {}) {
        const { data } = await api.get("/borrows/my", { params });
        return data;
    },
    async cancelBorrow(id) {
        const { data } = await api.patch(`/borrows/${encodeURIComponent(id)}/cancel`);
        return data;
    },
    async extendBorrow(id) {
        const { data } = await api.patch(`/borrows/${encodeURIComponent(id)}/extend`);
        return data;
    },
    async getAllBorrows(params = {}) {
        const { data } = await api.get("/borrows", { params });
        return data;
    },
    async approveBorrow(id) {
        const { data } = await api.patch(`/borrows/${encodeURIComponent(id)}/approve`);
        return data;
    },
    async rejectBorrow(id, ghiChu) {
        const { data } = await api.patch(`/borrows/${encodeURIComponent(id)}/reject`, {
            GhiChu: ghiChu,
        });
        return data;
    },
    async handoverBorrow(id) {
        const { data } = await api.patch(`/borrows/${encodeURIComponent(id)}/handover`);
        return data;
    },
    async returnBorrow(id, ghiChu) {
        const { data } = await api.patch(`/borrows/${encodeURIComponent(id)}/return`, {
            GhiChu: ghiChu,
        });
        return data;
    },
    async reportLostBorrow(id, ghiChu) {
        const { data } = await api.patch(`/borrows/${encodeURIComponent(id)}/lost`, {
            GhiChu: ghiChu,
        });
        return data;
    },
};
