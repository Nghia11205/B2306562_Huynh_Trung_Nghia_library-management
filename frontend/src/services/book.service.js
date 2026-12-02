import api from "./api";

export const bookService = {
    async getBooks(params = {}) {
        const { data } = await api.get("/books", { params });
        return data;
    },
    async getBook(idOrCode) {
        const { data } = await api.get(`/books/${encodeURIComponent(idOrCode)}`);
        return data;
    },
    async createBook(formData) {
        const { data } = await api.post("/books", formData);
        return data;
    },
    async updateBook(idOrCode, formData) {
        const { data } = await api.put(`/books/${encodeURIComponent(idOrCode)}`, formData);
        return data;
    },
    async deleteBook(idOrCode) {
        const { data } = await api.delete(`/books/${encodeURIComponent(idOrCode)}`);
        return data;
    },
    async getReviews(maSach) {
        const { data } = await api.get(`/books/${encodeURIComponent(maSach)}/reviews`);
        return data;
    },
    async createReview(maSach, payload) {
        const { data } = await api.post(`/books/${encodeURIComponent(maSach)}/reviews`, payload);
        return data;
    },
    async deleteReview(maSach, reviewId) {
        const { data } = await api.delete(
            `/books/${encodeURIComponent(maSach)}/reviews/${encodeURIComponent(reviewId)}`
        );
        return data;
    },
};
