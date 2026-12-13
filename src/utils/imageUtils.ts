export interface ProcessedImageResult {
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
}

const MAX_RAW_FILE_BYTES = 30 * 1024 * 1024; // 30 MB safety limit before decode
const TARGET_MAX_DIMENSION = 720;
const FALLBACK_MAX_DIMENSION = 540;
const TARGET_MAX_ENCODED_BYTES = 350 * 1024; // ~350 KB target for fast IDB & JSON backup
const HARD_MAX_ENCODED_BYTES = 650 * 1024; // ~650 KB hard cap per product image

const ALLOWED_IMAGE_EXTENSIONS = new Set([
  'jpg',
  'jpeg',
  'png',
  'webp',
  'heic',
  'heif',
  'gif',
  'bmp',
  'avif',
]);

export function getFileExtension(fileName: string): string {
  const parts = fileName.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

export function isHeicOrHeifFile(file: {name: string; type: string}): boolean {
  const ext = getFileExtension(file.name);
  const mime = file.type.toLowerCase();
  return (
    ext === 'heic' ||
    ext === 'heif' ||
    mime === 'image/heic' ||
    mime === 'image/heif' ||
    mime === 'image/heic-sequence' ||
    mime === 'image/heif-sequence'
  );
}

export function isSupportedImageCandidate(file: {name: string; type: string; size: number}): {
  valid: boolean;
  error?: string;
} {
  if (file.size <= 0) {
    return {valid: false, error: 'Tệp ảnh bị rỗng hoặc không đọc được.'};
  }

  if (file.size > MAX_RAW_FILE_BYTES) {
    return {
      valid: false,
      error: 'Ảnh gốc quá lớn (vượt quá 30 MB). Vui lòng chọn ảnh nhẹ hơn.',
    };
  }

  const mime = file.type.toLowerCase();
  const ext = getFileExtension(file.name);

  if (mime.startsWith('image/')) {
    return {valid: true};
  }

  if (mime === '' && ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
    return {valid: true};
  }

  if (ALLOWED_IMAGE_EXTENSIONS.has(ext)) {
    return {valid: true};
  }

  return {
    valid: false,
    error: 'Tệp đã chọn không phải hình ảnh hợp lệ (chỉ hỗ trợ JPEG, PNG, WebP, HEIC/HEIF...).',
  };
}

export function estimateDataUrlBytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx === -1) return dataUrl.length;
  const base64 = dataUrl.slice(commaIdx + 1);
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
}

export function calculateScaledDimensions(
  srcWidth: number,
  srcHeight: number,
  maxDimension: number,
): {width: number; height: number} {
  if (srcWidth <= 0 || srcHeight <= 0) {
    return {width: maxDimension, height: maxDimension};
  }
  const longest = Math.max(srcWidth, srcHeight);
  if (longest <= maxDimension) {
    return {width: srcWidth, height: srcHeight};
  }
  const scale = maxDimension / longest;
  return {
    width: Math.max(1, Math.round(srcWidth * scale)),
    height: Math.max(1, Math.round(srcHeight * scale)),
  };
}

async function decodeToCanvasSource(file: File): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        cleanup: () => {
          bitmap.close();
        },
      };
    } catch {
      // Fallback to HTMLImageElement below (handles browsers where createImageBitmap rejects certain MIME/HEIC cases)
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'));
      element.src = objectUrl;
    });

    if (typeof img.decode === 'function') {
      try {
        await img.decode();
      } catch {
        // Ignore if onload already decoded pixels
      }
    }

    const width = img.naturalWidth || img.width;
    const height = img.naturalHeight || img.height;
    if (!width || !height) {
      URL.revokeObjectURL(objectUrl);
      throw new Error('IMAGE_EMPTY_DIMENSIONS');
    }

    return {
      width,
      height,
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

function encodeCanvasJpeg(
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  width: number,
  height: number,
  quality: number,
): ProcessedImageResult {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ xử lý ảnh (Canvas 2D).');
  }

  // Fill white background so transparent PNGs compress cleanly to JPEG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  draw(ctx, width, height);

  const mimeType = 'image/jpeg';
  const dataUrl = canvas.toDataURL(mimeType, quality);
  if (!dataUrl.startsWith('data:image/')) {
    throw new Error('Không thể nén ảnh trên thiết bị này.');
  }

  return {
    dataUrl,
    mimeType,
    width,
    height,
    sizeBytes: estimateDataUrlBytes(dataUrl),
  };
}

/**
 * Validates, decodes (including iOS Photos / HEIC check), resizes, and compresses
 * a user-selected image into an independent local dataUrl suitable for IndexedDB.
 */
export async function processProductImageFile(file: File): Promise<ProcessedImageResult> {
  const check = isSupportedImageCandidate(file);
  if (!check.valid) {
    throw new Error(check.error ?? 'Tệp ảnh không hợp lệ.');
  }

  let decoded: Awaited<ReturnType<typeof decodeToCanvasSource>>;
  try {
    decoded = await decodeToCanvasSource(file);
  } catch {
    if (isHeicOrHeifFile(file)) {
      throw new Error(
        'Thiết bị hoặc trình duyệt này chưa giải mã được ảnh HEIC/HEIF. Trên iPhone, bạn có thể chọn ảnh khác hoặc vào Cài đặt > Camera > Định dạng > Tương thích nhất.',
      );
    }
    throw new Error(
      'Không thể đọc tệp ảnh này. Vui lòng chọn ảnh khác (JPEG, PNG hoặc WebP).',
    );
  }

  try {
    const primaryDims = calculateScaledDimensions(
      decoded.width,
      decoded.height,
      TARGET_MAX_DIMENSION,
    );

    const attempts: Array<{w: number; h: number; q: number}> = [
      {w: primaryDims.width, h: primaryDims.height, q: 0.82},
      {w: primaryDims.width, h: primaryDims.height, q: 0.68},
      {w: primaryDims.width, h: primaryDims.height, q: 0.55},
    ];

    const fallbackDims = calculateScaledDimensions(
      decoded.width,
      decoded.height,
      FALLBACK_MAX_DIMENSION,
    );
    attempts.push({w: fallbackDims.width, h: fallbackDims.height, q: 0.55});

    let lastResult: ProcessedImageResult | null = null;
    for (const attempt of attempts) {
      const result = encodeCanvasJpeg(decoded.draw, attempt.w, attempt.h, attempt.q);
      lastResult = result;
      if (result.sizeBytes <= TARGET_MAX_ENCODED_BYTES) {
        return result;
      }
    }

    if (lastResult && lastResult.sizeBytes <= HARD_MAX_ENCODED_BYTES) {
      return lastResult;
    }

    throw new Error(
      'Ảnh sau khi nén vẫn quá lớn để lưu an toàn. Vui lòng chọn ảnh khác nhỏ hơn.',
    );
  } finally {
    decoded.cleanup();
  }
}
