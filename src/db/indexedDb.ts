import type {
  BackupPayload,
  Category,
  Order,
  PendingEditDraft,
  Product,
  ProductImage,
  Supplier,
} from '../types/models';

const DB_NAME = 'dat_hang_nhanh_db';
export const DB_VERSION = 2;

export const STORES = {
  SUPPLIERS: 'suppliers',
  CATEGORIES: 'categories',
  PRODUCTS: 'products',
  ORDERS: 'orders',
  DRAFTS: 'drafts',
  PRODUCT_IMAGES: 'productImages',
} as const;

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = request.result;
      const oldVersion = event.oldVersion;

      // Never delete existing object stores on version upgrades (Requirement 10)
      if (oldVersion < 1) {
        if (!db.objectStoreNames.contains(STORES.SUPPLIERS)) {
          db.createObjectStore(STORES.SUPPLIERS, {keyPath: 'id'});
        }

        if (!db.objectStoreNames.contains(STORES.CATEGORIES)) {
          const catStore = db.createObjectStore(STORES.CATEGORIES, {keyPath: 'id'});
          catStore.createIndex('supplierId', 'supplierId', {unique: false});
        }

        if (!db.objectStoreNames.contains(STORES.PRODUCTS)) {
          const prodStore = db.createObjectStore(STORES.PRODUCTS, {keyPath: 'id'});
          prodStore.createIndex('supplierId', 'supplierId', {unique: false});
          prodStore.createIndex('categoryId', 'categoryId', {unique: false});
        }

        if (!db.objectStoreNames.contains(STORES.ORDERS)) {
          const orderStore = db.createObjectStore(STORES.ORDERS, {keyPath: 'id'});
          orderStore.createIndex('supplierId', 'supplierId', {unique: false});
          orderStore.createIndex('deliveryDate', 'deliveryDate', {unique: false});
          orderStore.createIndex('supplier_date', ['supplierId', 'deliveryDate'], {unique: true});
        }

        if (!db.objectStoreNames.contains(STORES.DRAFTS)) {
          const draftStore = db.createObjectStore(STORES.DRAFTS, {keyPath: 'id'});
          draftStore.createIndex('supplierId', 'supplierId', {unique: false});
        }
      }

      if (oldVersion < 2) {
        if (!db.objectStoreNames.contains(STORES.PRODUCT_IMAGES)) {
          db.createObjectStore(STORES.PRODUCT_IMAGES, {keyPath: 'productId'});
        }
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error('Không thể mở cơ sở dữ liệu IndexedDB.'));
    };
  });

  return dbPromise;
}

function reqToPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Lỗi thao tác IndexedDB.'));
  });
}

function mapTransactionError(error: DOMException | null, fallback: string): Error {
  if (
    error &&
    (error.name === 'QuotaExceededError' ||
      error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      error.code === 22)
  ) {
    return new Error(
      'Bộ nhớ thiết bị đã đầy, không thể lưu thêm dữ liệu hoặc ảnh. Hãy xóa bớt ảnh cũ hoặc giải phóng dung lượng trống trên iPhone.',
    );
  }
  return error ?? new Error(fallback);
}

function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(mapTransactionError(tx.error, 'Giao dịch IndexedDB thất bại.'));
    tx.onabort = () => reject(mapTransactionError(tx.error, 'Giao dịch IndexedDB bị hủy.'));
  });
}

export async function getAllData(): Promise<{
  suppliers: Supplier[];
  categories: Category[];
  products: Product[];
  orders: Order[];
  drafts: PendingEditDraft[];
  productImages: ProductImage[];
}> {
  const db = await openDatabase();
  const tx = db.transaction(
    [
      STORES.SUPPLIERS,
      STORES.CATEGORIES,
      STORES.PRODUCTS,
      STORES.ORDERS,
      STORES.DRAFTS,
      STORES.PRODUCT_IMAGES,
    ],
    'readonly',
  );

  const [suppliers, categories, products, orders, drafts, productImages] = await Promise.all([
    reqToPromise<Supplier[]>(tx.objectStore(STORES.SUPPLIERS).getAll()),
    reqToPromise<Category[]>(tx.objectStore(STORES.CATEGORIES).getAll()),
    reqToPromise<Product[]>(tx.objectStore(STORES.PRODUCTS).getAll()),
    reqToPromise<Order[]>(tx.objectStore(STORES.ORDERS).getAll()),
    reqToPromise<PendingEditDraft[]>(tx.objectStore(STORES.DRAFTS).getAll()),
    reqToPromise<ProductImage[]>(tx.objectStore(STORES.PRODUCT_IMAGES).getAll()),
  ]);

  await txDone(tx);

  return {
    suppliers: suppliers.sort((a, b) => a.createdAt - b.createdAt),
    categories: categories.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt),
    products: products.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt),
    orders: orders.sort((a, b) => b.deliveryDate.localeCompare(a.deliveryDate)),
    drafts,
    productImages,
  };
}

export async function putSupplier(supplier: Supplier): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.SUPPLIERS, 'readwrite');
  tx.objectStore(STORES.SUPPLIERS).put(supplier);
  await txDone(tx);
}

export async function deleteSupplierCascade(supplierId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    [
      STORES.SUPPLIERS,
      STORES.CATEGORIES,
      STORES.PRODUCTS,
      STORES.ORDERS,
      STORES.DRAFTS,
      STORES.PRODUCT_IMAGES,
    ],
    'readwrite',
  );

  tx.objectStore(STORES.SUPPLIERS).delete(supplierId);

  const deleteByIndex = async (storeName: string) => {
    const store = tx.objectStore(storeName);
    const index = store.index('supplierId');
    const keys = await reqToPromise<IDBValidKey[]>(index.getAllKeys(supplierId));
    for (const key of keys) {
      store.delete(key);
    }
    return keys;
  };

  const [, productKeys] = await Promise.all([
    deleteByIndex(STORES.CATEGORIES),
    deleteByIndex(STORES.PRODUCTS),
    deleteByIndex(STORES.ORDERS),
    deleteByIndex(STORES.DRAFTS),
  ]);

  const imgStore = tx.objectStore(STORES.PRODUCT_IMAGES);
  for (const prodKey of productKeys) {
    imgStore.delete(prodKey);
  }

  await txDone(tx);
}

export async function putCategory(category: Category): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.CATEGORIES, 'readwrite');
  tx.objectStore(STORES.CATEGORIES).put(category);
  await txDone(tx);
}

export async function putCategoriesBatch(categories: Category[]): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.CATEGORIES, 'readwrite');
  const store = tx.objectStore(STORES.CATEGORIES);
  for (const cat of categories) {
    store.put(cat);
  }
  await txDone(tx);
}

export async function deleteCategoryAndUnlinkProducts(categoryId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.CATEGORIES, STORES.PRODUCTS], 'readwrite');
  tx.objectStore(STORES.CATEGORIES).delete(categoryId);

  const prodStore = tx.objectStore(STORES.PRODUCTS);
  const prodIndex = prodStore.index('categoryId');
  const affectedProducts = await reqToPromise<Product[]>(prodIndex.getAll(categoryId));
  for (const prod of affectedProducts) {
    prodStore.put({...prod, categoryId: null});
  }

  await txDone(tx);
}

export async function putProduct(product: Product): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.PRODUCTS, 'readwrite');
  tx.objectStore(STORES.PRODUCTS).put(product);
  await txDone(tx);
}

export async function putProductsBatch(products: Product[]): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.PRODUCTS, 'readwrite');
  const store = tx.objectStore(STORES.PRODUCTS);
  for (const prod of products) {
    store.put(prod);
  }
  await txDone(tx);
}

export async function deleteProductById(productId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.PRODUCTS, STORES.PRODUCT_IMAGES], 'readwrite');
  tx.objectStore(STORES.PRODUCTS).delete(productId);
  tx.objectStore(STORES.PRODUCT_IMAGES).delete(productId);
  await txDone(tx);
}

export async function putProductImage(image: ProductImage): Promise<void> {
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const estimate = await navigator.storage.estimate();
      if (
        typeof estimate.quota === 'number' &&
        typeof estimate.usage === 'number' &&
        estimate.quota > 0
      ) {
        const remaining = estimate.quota - estimate.usage;
        const needed = Math.max(image.sizeBytes, image.dataUrl.length);
        if (remaining < needed) {
          throw new Error(
            'Bộ nhớ thiết bị đã gần đầy, không đủ dung lượng để lưu ảnh sản phẩm này.',
          );
        }
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes('Bộ nhớ thiết bị')) {
        throw err;
      }
      // Ignore unsupported storage.estimate implementations and rely on actual IDB commit
    }
  }

  const db = await openDatabase();
  const tx = db.transaction(STORES.PRODUCT_IMAGES, 'readwrite');
  tx.objectStore(STORES.PRODUCT_IMAGES).put(image);
  await txDone(tx);
}

export async function deleteProductImage(productId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.PRODUCT_IMAGES, 'readwrite');
  tx.objectStore(STORES.PRODUCT_IMAGES).delete(productId);
  await txDone(tx);
}

export async function putOrder(order: Order): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.ORDERS, 'readwrite');
  tx.objectStore(STORES.ORDERS).put(order);
  await txDone(tx);
}

export async function putOrdersBatch(orders: Order[]): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.ORDERS, 'readwrite');
  const store = tx.objectStore(STORES.ORDERS);
  for (const order of orders) {
    store.put(order);
  }
  await txDone(tx);
}

export async function deleteOrderById(orderId: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction([STORES.ORDERS, STORES.DRAFTS], 'readwrite');
  tx.objectStore(STORES.ORDERS).delete(orderId);
  tx.objectStore(STORES.DRAFTS).delete(orderId);
  await txDone(tx);
}

export async function putPendingDraft(draft: PendingEditDraft): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.DRAFTS, 'readwrite');
  tx.objectStore(STORES.DRAFTS).put(draft);
  await txDone(tx);
}

export async function deletePendingDraft(id: string): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(STORES.DRAFTS, 'readwrite');
  tx.objectStore(STORES.DRAFTS).delete(id);
  await txDone(tx);
}

export async function duplicateSupplierData(
  supplier: Supplier,
  categories: Category[],
  products: Product[],
  productImages: ProductImage[] = [],
): Promise<{
  supplier: Supplier;
  categories: Category[];
  products: Product[];
  productImages: ProductImage[];
}> {
  const db = await openDatabase();
  const tx = db.transaction(
    [STORES.SUPPLIERS, STORES.CATEGORIES, STORES.PRODUCTS, STORES.PRODUCT_IMAGES],
    'readwrite',
  );

  tx.objectStore(STORES.SUPPLIERS).put(supplier);
  const catStore = tx.objectStore(STORES.CATEGORIES);
  for (const cat of categories) catStore.put(cat);

  const prodStore = tx.objectStore(STORES.PRODUCTS);
  for (const prod of products) prodStore.put(prod);

  const imgStore = tx.objectStore(STORES.PRODUCT_IMAGES);
  for (const img of productImages) imgStore.put(img);

  await txDone(tx);
  return {supplier, categories, products, productImages};
}

export async function restoreFromBackupPayload(payload: BackupPayload): Promise<void> {
  const db = await openDatabase();
  const tx = db.transaction(
    [
      STORES.SUPPLIERS,
      STORES.CATEGORIES,
      STORES.PRODUCTS,
      STORES.ORDERS,
      STORES.DRAFTS,
      STORES.PRODUCT_IMAGES,
    ],
    'readwrite',
  );

  tx.objectStore(STORES.SUPPLIERS).clear();
  tx.objectStore(STORES.CATEGORIES).clear();
  tx.objectStore(STORES.PRODUCTS).clear();
  tx.objectStore(STORES.ORDERS).clear();
  tx.objectStore(STORES.DRAFTS).clear();
  tx.objectStore(STORES.PRODUCT_IMAGES).clear();

  const supStore = tx.objectStore(STORES.SUPPLIERS);
  for (const s of payload.data.suppliers) supStore.put(s);

  const catStore = tx.objectStore(STORES.CATEGORIES);
  for (const c of payload.data.categories) catStore.put(c);

  const prodStore = tx.objectStore(STORES.PRODUCTS);
  for (const p of payload.data.products) prodStore.put(p);

  const orderStore = tx.objectStore(STORES.ORDERS);
  for (const o of payload.data.orders) orderStore.put(o);

  const imgStore = tx.objectStore(STORES.PRODUCT_IMAGES);
  for (const img of payload.data.productImages ?? []) imgStore.put(img);

  await txDone(tx);
}
