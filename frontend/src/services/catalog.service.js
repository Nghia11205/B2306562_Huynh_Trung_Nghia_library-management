import api from "./api";

export const catalogService = {
    async getPublishers(params = {}) {
        const { data } = await api.get("/publishers", { params });
        return data;
    },
    async createPublisher(payload) {
        const { data } = await api.post("/publishers", payload);
        return data;
    },
    async updatePublisher(idOrCode, payload) {
        const { data } = await api.put(`/publishers/${encodeURIComponent(idOrCode)}`, payload);
        return data;
    },
    async deletePublisher(idOrCode) {
        const { data } = await api.delete(`/publishers/${encodeURIComponent(idOrCode)}`);
        return data;
    },

    async getCategories(params = {}) {
        const { data } = await api.get("/categories", { params });
        return data;
    },
    async createCategory(payload) {
        const { data } = await api.post("/categories", payload);
        return data;
    },
    async updateCategory(idOrCode, payload) {
        const { data } = await api.put(`/categories/${encodeURIComponent(idOrCode)}`, payload);
        return data;
    },
    async deleteCategory(idOrCode) {
        const { data } = await api.delete(`/categories/${encodeURIComponent(idOrCode)}`);
        return data;
    },
};
