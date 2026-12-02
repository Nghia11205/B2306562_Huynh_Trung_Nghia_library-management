import api from "./api";

export const adminService = {
    async getNotifications(params = {}) {
        const { data } = await api.get("/notifications", { params });
        return data;
    },
    async markNotificationRead(id) {
        const { data } = await api.patch(`/notifications/${encodeURIComponent(id)}/read`);
        return data;
    },
    async markAllNotificationsRead() {
        const { data } = await api.patch("/notifications/read-all");
        return data;
    },

    async getReaders(params = {}) {
        const { data } = await api.get("/users/readers", { params });
        return data;
    },
    async updateReaderStatus(idOrCode, payload) {
        const { data } = await api.patch(
            `/users/readers/${encodeURIComponent(idOrCode)}/status`,
            payload
        );
        return data;
    },
    async unblacklistReader(idOrCode, payload = {}) {
        const { data } = await api.patch(
            `/users/readers/${encodeURIComponent(idOrCode)}/unblacklist`,
            payload
        );
        return data;
    },

    async getStaffs(params = {}) {
        const { data } = await api.get("/users/staffs", { params });
        return data;
    },
    async createStaff(payload) {
        const { data } = await api.post("/users/staffs", payload);
        return data;
    },
    async updateStaffStatus(idOrCode, payload) {
        const { data } = await api.patch(
            `/users/staffs/${encodeURIComponent(idOrCode)}/status`,
            payload
        );
        return data;
    },

    async getOverviewStats(params = {}) {
        const { data } = await api.get("/stats/overview", { params });
        return data;
    },
};
