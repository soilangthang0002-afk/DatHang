export type OrderLanguage = 'vi' | 'cs';

export type OrderStatus = 'draft' | 'confirmed' | 'exported';

export type DateFormatStyle = 'short' | 'full';

export interface MessageTemplate {
  templateBody: string;
  itemFormat: string;
  groupByCategory: boolean;
  dateStyle: DateFormatStyle;
}

export interface Supplier {
  id: string;
  name: string;
  language: OrderLanguage;
  contactInfo: string;
  notes: string;
  messageTemplate: MessageTemplate;
  createdAt: number;
  updatedAt: number;
}

export interface Category {
  id: string;
  supplierId: string;
  name: string;
  sortOrder: number;
  createdAt: number;
}

export interface Product {
  id: string;
  supplierId: string;
  categoryId: string | null;
  name: string;
  unit: string;
  isActive: boolean;
  sortOrder: number;
  createdAt: number;
}

export interface OrderItemSnapshot {
  productId: string;
  productName: string;
  unit: string;
  categoryName: string;
  quantity: number;
}

export interface Order {
  id: string; // `${supplierId}__${deliveryDate}` — guarantees 1 order per supplier per date
  supplierId: string;
  deliveryDate: string; // YYYY-MM-DD
  status: OrderStatus;
  items: OrderItemSnapshot[];
  excludedProductIds?: string[]; // Products hidden ("không đặt") for this supplier & deliveryDate
  createdAt: number;
  updatedAt: number;
  confirmedAt?: number;
  exportedAt?: number;
}

export interface PendingEditDraft {
  id: string; // `${supplierId}__${deliveryDate}`
  supplierId: string;
  deliveryDate: string;
  quantities: Record<string, string>;
  updatedAt: number;
}

export interface ProductImage {
  productId: string;
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  updatedAt: number;
}

export interface BackupPayload {
  app: 'dat-hang-nhanh';
  schemaVersion: number;
  exportedAt: string;
  data: {
    suppliers: Supplier[];
    categories: Category[];
    products: Product[];
    orders: Order[];
    productImages?: ProductImage[];
  };
}
