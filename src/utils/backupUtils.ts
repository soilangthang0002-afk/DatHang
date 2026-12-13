import type {
  BackupPayload,
  Category,
  Order,
  Product,
  ProductImage,
  Supplier,
} from '../types/models';

export function createBackupPayload(data: {
  suppliers: Supplier[];
  categories: Category[];
  products: Product[];
  orders: Order[];
  productImages?: ProductImage[];
}): BackupPayload {
  return {
    app: 'dat-hang-nhanh',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    data: {
      suppliers: data.suppliers,
      categories: data.categories,
      products: data.products,
      orders: data.orders,
      productImages: data.productImages ?? [],
    },
  };
}

export function downloadBackupJson(payload: BackupPayload): string {
  const json = JSON.stringify(payload, null, 2);
  const blob = new Blob([json], {type: 'application/json;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    '-',
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
  ].join('');
  const filename = `dat-hang-nhanh-backup-${stamp}.json`;

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export interface BackupValidationResult {
  valid: boolean;
  error?: string;
  payload?: BackupPayload;
  summary?: {
    suppliersCount: number;
    categoriesCount: number;
    productsCount: number;
    ordersCount: number;
    imagesCount: number;
    exportedAt: string;
  };
}

export function validateBackupJson(rawText: string): BackupValidationResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {valid: false, error: 'Tệp không phải định dạng JSON hợp lệ.'};
  }

  if (!parsed || typeof parsed !== 'object') {
    return {valid: false, error: 'Cấu trúc tệp sao lưu không hợp lệ.'};
  }

  const obj = parsed as Record<string, unknown>;
  if (obj.app !== 'dat-hang-nhanh') {
    return {valid: false, error: 'Tệp này không thuộc ứng dụng Đặt Hàng Nhanh.'};
  }

  if (typeof obj.schemaVersion !== 'number' || obj.schemaVersion < 1) {
    return {valid: false, error: 'Phiên bản sao lưu không được hỗ trợ.'};
  }

  if (!obj.data || typeof obj.data !== 'object') {
    return {valid: false, error: 'Thiếu dữ liệu chính trong tệp sao lưu.'};
  }

  const data = obj.data as Record<string, unknown>;
  if (
    !Array.isArray(data.suppliers) ||
    !Array.isArray(data.categories) ||
    !Array.isArray(data.products) ||
    !Array.isArray(data.orders)
  ) {
    return {
      valid: false,
      error: 'Dữ liệu đối tác, nhóm hàng, sản phẩm hoặc đơn hàng bị thiếu hoặc sai định dạng.',
    };
  }

  for (const s of data.suppliers) {
    if (
      !s ||
      typeof s !== 'object' ||
      typeof (s as Supplier).id !== 'string' ||
      typeof (s as Supplier).name !== 'string'
    ) {
      return {valid: false, error: 'Dữ liệu đối tác trong tệp bị lỗi.'};
    }
  }

  for (const p of data.products) {
    if (
      !p ||
      typeof p !== 'object' ||
      typeof (p as Product).id !== 'string' ||
      typeof (p as Product).name !== 'string'
    ) {
      return {valid: false, error: 'Dữ liệu sản phẩm trong tệp bị lỗi.'};
    }
  }

  for (const o of data.orders) {
    if (
      !o ||
      typeof o !== 'object' ||
      typeof (o as Order).id !== 'string' ||
      typeof (o as Order).supplierId !== 'string' ||
      typeof (o as Order).deliveryDate !== 'string' ||
      !Array.isArray((o as Order).items)
    ) {
      return {valid: false, error: 'Dữ liệu đơn hàng trong tệp bị lỗi.'};
    }

    const excluded = (o as Order).excludedProductIds;
    if (
      excluded !== undefined &&
      (!Array.isArray(excluded) || excluded.some((id) => typeof id !== 'string'))
    ) {
      return {valid: false, error: 'Dữ liệu mặt hàng không đặt trong đơn hàng bị lỗi.'};
    }
  }

  // Backward compatibility: older backups may not contain `productImages`
  let validatedImages: ProductImage[] = [];
  if (data.productImages !== undefined) {
    if (!Array.isArray(data.productImages)) {
      return {valid: false, error: 'Dữ liệu ảnh sản phẩm trong tệp sao lưu sai định dạng.'};
    }
    for (const img of data.productImages) {
      if (
        !img ||
        typeof img !== 'object' ||
        typeof (img as ProductImage).productId !== 'string' ||
        typeof (img as ProductImage).dataUrl !== 'string' ||
        !(img as ProductImage).dataUrl.startsWith('data:image/')
      ) {
        return {valid: false, error: 'Một bản ghi ảnh sản phẩm trong tệp sao lưu bị lỗi.'};
      }
    }
    validatedImages = data.productImages as ProductImage[];
  }

  const rawPayload = parsed as BackupPayload;
  const normalizedPayload: BackupPayload = {
    ...rawPayload,
    data: {
      ...rawPayload.data,
      productImages: validatedImages,
    },
  };

  return {
    valid: true,
    payload: normalizedPayload,
    summary: {
      suppliersCount: normalizedPayload.data.suppliers.length,
      categoriesCount: normalizedPayload.data.categories.length,
      productsCount: normalizedPayload.data.products.length,
      ordersCount: normalizedPayload.data.orders.length,
      imagesCount: validatedImages.length,
      exportedAt: normalizedPayload.exportedAt || '',
    },
  };
}
