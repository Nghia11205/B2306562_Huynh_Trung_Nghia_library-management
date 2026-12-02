import api from "./api";

export const authService = {
    async register(payload) {
        const { data } = await api.post("/auth/register", payload);
        return data;
    },
    async loginReader(payload) {
        const { data } = await api.post("/auth/login", payload);
        return data;
    },
    async loginStaff(payload) {
        const { data } = await api.post("/auth/staff/login", payload);
        return data;
    },
    async getMe() {
        const { data } = await api.get("/auth/me");
        return data;
    },
    async updateProfile(payload) {
        const { data } = await api.put("/auth/profile", payload);
        return data;
    },
    async changePassword(payload) {
        const { data } = await api.patch("/auth/password", payload);
        return data;
    },
};
