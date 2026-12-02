function loadImageFromFile(file) {
    return new Promise((resolve, reject) => {
        const tempUrl = URL.createObjectURL(file);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(tempUrl);
            resolve(img);
        };
        img.onerror = () => {
            URL.revokeObjectURL(tempUrl);
            reject(new Error("Không thể đọc tệp hình ảnh"));
        };
        img.src = tempUrl;
    });
}

function getTrimmedBounds(ctx, width, height) {
    const { data } = ctx.getImageData(0, 0, width, height);
    const threshold = 246;

    const isContentPixel = (x, y) => {
        const idx = (y * width + x) * 4;
        const a = data[idx + 3];
        if (a <= 20) return false;
        return data[idx] < threshold || data[idx + 1] < threshold || data[idx + 2] < threshold;
    };

    const rowHasContent = (y) => {
        for (let x = 0; x < width; x += 2) {
            if (isContentPixel(x, y)) return true;
        }
        return false;
    };

    const colHasContent = (x, yStart, yEnd) => {
        for (let y = yStart; y <= yEnd; y += 2) {
            if (isContentPixel(x, y)) return true;
        }
        return false;
    };

    let top = 0;
    while (top < height && !rowHasContent(top)) top += 1;
    let bottom = height - 1;
    while (bottom > top && !rowHasContent(bottom)) bottom -= 1;

    let left = 0;
    while (left < width && !colHasContent(left, top, bottom)) left += 1;
    let right = width - 1;
    while (right > left && !colHasContent(right, top, bottom)) right -= 1;

    // Cắt lẹm nhẹ 2px ở những cạnh đã cắt viền trắng để loại bỏ đường viền mảnh 1px nếu có
    if (left > 4) left += 2;
    if (right < width - 5) right -= 2;
    if (top > 4) top += 2;
    if (bottom < height - 5) bottom -= 2;

    const sw = right - left + 1;
    const sh = bottom - top + 1;
    if (sw < 80 || sh < 80) {
        return { sx: 0, sy: 0, sw: width, sh: height };
    }
    return { sx: left, sy: top, sw, sh };
}

/**
 * Chuẩn hóa ảnh bìa sách ngay trên trình duyệt trước khi upload:
 * - Tự động cắt viền trắng thừa nếu ảnh có tỷ lệ vuông/ngang (thường gặp khi lưu từ sàn TMĐT)
 * - Thu gọn chiều ngang tối đa 640px và xuất về JPEG nhẹ, sắc nét
 */
export async function normalizeBookCoverFile(file, { maxWidth = 640, quality = 0.88 } = {}) {
    if (!file || !file.type?.startsWith("image/") || file.type === "image/gif") {
        return file;
    }

    try {
        const img = await loadImageFromFile(file);
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        if (!srcW || !srcH) return file;

        const srcCanvas = document.createElement("canvas");
        srcCanvas.width = srcW;
        srcCanvas.height = srcH;
        const srcCtx = srcCanvas.getContext("2d", { willReadFrequently: true });
        if (!srcCtx) return file;

        srcCtx.fillStyle = "#ffffff";
        srcCtx.fillRect(0, 0, srcW, srcH);
        srcCtx.drawImage(img, 0, 0, srcW, srcH);

        let crop = { sx: 0, sy: 0, sw: srcW, sh: srcH };
        if (srcW / srcH > 0.85) {
            crop = getTrimmedBounds(srcCtx, srcW, srcH);
        }

        const dstW = Math.min(maxWidth, crop.sw);
        const dstH = Math.max(1, Math.round((crop.sh * dstW) / crop.sw));

        const dstCanvas = document.createElement("canvas");
        dstCanvas.width = dstW;
        dstCanvas.height = dstH;
        const dstCtx = dstCanvas.getContext("2d");
        if (!dstCtx) return file;

        dstCtx.fillStyle = "#ffffff";
        dstCtx.fillRect(0, 0, dstW, dstH);
        dstCtx.imageSmoothingEnabled = true;
        dstCtx.imageSmoothingQuality = "high";
        dstCtx.drawImage(srcCanvas, crop.sx, crop.sy, crop.sw, crop.sh, 0, 0, dstW, dstH);

        const blob = await new Promise((resolve) => dstCanvas.toBlob(resolve, "image/jpeg", quality));
        if (!blob) return file;

        const baseName = (file.name || "book-cover").replace(/\.[^.]+$/, "");
        return new File([blob], `${baseName}.jpg`, {
            type: "image/jpeg",
            lastModified: Date.now(),
        });
    } catch {
        return file;
    }
}
