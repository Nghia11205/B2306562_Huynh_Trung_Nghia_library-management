/**
 * Sinh mã nghiệp vụ tự động tăng dần theo tiền tố (VD: NXB-0001, SACH-0001, DG-00001).
 * Đọc các mã hiện có khớp định dạng để tránh trùng lặp ngay cả khi có bản ghi bị xóa.
 */
async function generateNextCode(collection, fieldName, prefix, padLength = 4) {
    const pattern = new RegExp(`^${prefix}-(\\d+)$`);
    const docs = await collection
        .find({ [fieldName]: { $regex: `^${prefix}-\\d+$` } }, { projection: { [fieldName]: 1 } })
        .toArray();

    let maxNum = 0;
    for (const doc of docs) {
        const match = String(doc[fieldName] || "").match(pattern);
        if (match) {
            const num = Number.parseInt(match[1], 10);
            if (num > maxNum) {
                maxNum = num;
            }
        }
    }

    const nextNumber = String(maxNum + 1).padStart(padLength, "0");
    return `${prefix}-${nextNumber}`;
}

module.exports = {
    generateNextCode,
};
