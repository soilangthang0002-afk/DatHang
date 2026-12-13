import type {Category, Product, Supplier} from '../types/models';
import {createId} from './id';
import {getDefaultMessageTemplate} from './messageFormatter';

export function buildSampleCatalog(): {
  suppliers: Supplier[];
  categories: Category[];
  products: Product[];
} {
  const now = Date.now();

  const supViId = createId('sup');
  const supCsId = createId('sup');

  const supVi: Supplier = {
    id: supViId,
    name: 'Thực Phẩm Minh Anh',
    language: 'vi',
    contactInfo: 'Zalo / SĐT: +420 777 123 456',
    notes: 'Chốt đơn trước 20h mỗi tối để giao sáng hôm sau.',
    messageTemplate: getDefaultMessageTemplate('vi'),
    createdAt: now,
    updatedAt: now,
  };

  const supCs: Supplier = {
    id: supCsId,
    name: 'Maso & Drůbež Praha',
    language: 'cs',
    contactInfo: 'WhatsApp: +420 602 987 654',
    notes: 'Dodávka každé ráno mezi 6:00–8:00.',
    messageTemplate: getDefaultMessageTemplate('cs'),
    createdAt: now + 1,
    updatedAt: now + 1,
  };

  const catHeoId = createId('cat');
  const catBoId = createId('cat');
  const catGaId = createId('cat');
  const catKhacId = createId('cat');

  const catCsPorkId = createId('cat');
  const catCsChickenId = createId('cat');

  const categories: Category[] = [
    {id: catHeoId, supplierId: supViId, name: 'Thịt heo', sortOrder: 0, createdAt: now},
    {id: catBoId, supplierId: supViId, name: 'Thịt bò', sortOrder: 1, createdAt: now + 1},
    {id: catGaId, supplierId: supViId, name: 'Thịt gà', sortOrder: 2, createdAt: now + 2},
    {id: catKhacId, supplierId: supViId, name: 'Thực phẩm khác', sortOrder: 3, createdAt: now + 3},
    {id: catCsPorkId, supplierId: supCsId, name: 'Vepřové maso', sortOrder: 0, createdAt: now + 4},
    {id: catCsChickenId, supplierId: supCsId, name: 'Drůbež', sortOrder: 1, createdAt: now + 5},
  ];

  const products: Product[] = [
    {id: createId('prd'), supplierId: supViId, categoryId: catHeoId, name: 'Thịt ba chỉ', unit: 'kg', isActive: true, sortOrder: 0, createdAt: now},
    {id: createId('prd'), supplierId: supViId, categoryId: catHeoId, name: 'Thịt vai', unit: 'kg', isActive: true, sortOrder: 1, createdAt: now + 1},
    {id: createId('prd'), supplierId: supViId, categoryId: catHeoId, name: 'Sườn non', unit: 'kg', isActive: true, sortOrder: 2, createdAt: now + 2},
    {id: createId('prd'), supplierId: supViId, categoryId: catBoId, name: 'Thịt bò nạm', unit: 'kg', isActive: true, sortOrder: 3, createdAt: now + 3},
    {id: createId('prd'), supplierId: supViId, categoryId: catBoId, name: 'Thịt bò thăn', unit: 'kg', isActive: true, sortOrder: 4, createdAt: now + 4},
    {id: createId('prd'), supplierId: supViId, categoryId: catGaId, name: 'Thịt gà', unit: 'kg', isActive: true, sortOrder: 5, createdAt: now + 5},
    {id: createId('prd'), supplierId: supViId, categoryId: catGaId, name: 'Cánh gà', unit: 'kg', isActive: true, sortOrder: 6, createdAt: now + 6},
    {id: createId('prd'), supplierId: supViId, categoryId: catKhacId, name: 'Trứng gà', unit: 'khay', isActive: true, sortOrder: 7, createdAt: now + 7},
    {id: createId('prd'), supplierId: supViId, categoryId: catKhacId, name: 'Nước ngọt', unit: 'thùng', isActive: true, sortOrder: 8, createdAt: now + 8},

    {id: createId('prd'), supplierId: supCsId, categoryId: catCsPorkId, name: 'Vepřový bůček bez kosti', unit: 'kg', isActive: true, sortOrder: 0, createdAt: now + 9},
    {id: createId('prd'), supplierId: supCsId, categoryId: catCsPorkId, name: 'Vepřová plec', unit: 'kg', isActive: true, sortOrder: 1, createdAt: now + 10},
    {id: createId('prd'), supplierId: supCsId, categoryId: catCsChickenId, name: 'Kuřecí prsa', unit: 'kg', isActive: true, sortOrder: 2, createdAt: now + 11},
    {id: createId('prd'), supplierId: supCsId, categoryId: catCsChickenId, name: 'Kuřecí stehenní řízky', unit: 'kg', isActive: true, sortOrder: 3, createdAt: now + 12},
  ];

  return {
    suppliers: [supVi, supCs],
    categories,
    products,
  };
}
