import {
  ClipboardList,
  Database,
  ShoppingBag,
  Users,
} from 'lucide-react';
import React, {useCallback, useEffect, useState} from 'react';
import {BackupView} from './components/BackupView';
import {ConfirmDialog} from './components/ConfirmDialog';
import {ExportMessageModal} from './components/ExportMessageModal';
import {OfflineIndicator} from './components/OfflineIndicator';
import {OrderingView} from './components/OrderingView';
import {OrdersView} from './components/OrdersView';
import {PWAInstallButton} from './components/PWAInstallButton';
import {SuppliersView} from './components/SuppliersView';
import {useViewport} from './hooks/useViewport';
import {
  deleteCategoryAndUnlinkProducts,
  deleteOrderById,
  deletePendingDraft,
  deleteProductById,
  deleteProductImage,
  deleteSupplierCascade,
  duplicateSupplierData,
  getAllData,
  putCategoriesBatch,
  putCategory,
  putOrder,
  putOrdersBatch,
  putPendingDraft,
  putProduct,
  putProductImage,
  putProductsBatch,
  putSupplier,
  restoreFromBackupPayload,
} from './db/indexedDb';
import type {
  BackupPayload,
  Category,
  Order,
  OrderItemSnapshot,
  OrderLanguage,
  PendingEditDraft,
  Product,
  ProductImage,
  Supplier,
} from './types/models';
import {formatShortVNDate} from './utils/dateUtils';
import {createId} from './utils/id';
import type {ProcessedImageResult} from './utils/imageUtils';
import {getDefaultMessageTemplate} from './utils/messageFormatter';
import {buildSampleCatalog} from './utils/sampleData';

type MainTab = 'order' | 'orders' | 'suppliers' | 'backup';

type ConfirmState =
  | {type: 'none'}
  | {type: 'delete-order'; order: Order}
  | {type: 'delete-supplier'; supplier: Supplier}
  | {type: 'delete-category'; category: Category}
  | {type: 'delete-product'; product: Product; usedCount: number};

export default function App() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [productImages, setProductImages] = useState<ProductImage[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [drafts, setDrafts] = useState<PendingEditDraft[]>([]);

  const [activeTab, setActiveTab] = useState<MainTab>('order');
  const [selectedSupplierId, setSelectedSupplierId] = useState<string | null>(null);
  // CRITICAL (Master Spec 3.2 & T01): Never auto-select today's date on startup
  const [selectedDate, setSelectedDate] = useState<string | null>(null);

  const [exportModalState, setExportModalState] = useState<{
    open: boolean;
    supplier: Supplier | null;
    orders: Order[];
  }>({open: false, supplier: null, orders: []});

  const [confirmState, setConfirmState] = useState<ConfirmState>({type: 'none'});
  const viewport = useViewport();

  const loadAll = useCallback(async () => {
    try {
      const data = await getAllData();
      setSuppliers(data.suppliers);
      setCategories(data.categories);
      setProducts(data.products);
      setProductImages(data.productImages);
      setOrders(data.orders);
      setDrafts(data.drafts);
      setSelectedSupplierId((prev) => {
        if (prev && data.suppliers.some((s) => s.id === prev)) return prev;
        return data.suppliers[0]?.id ?? null;
      });
      setLoadError(null);
    } catch (err) {
      setLoadError(
        err instanceof Error ? err.message : 'Không thể tải dữ liệu từ bộ nhớ thiết bị.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleSelectSupplierInOrder = (supplierId: string) => {
    setSelectedSupplierId(supplierId);
    // Do not auto-select a delivery date when switching supplier
    setSelectedDate(null);
  };

  const handleSaveDraftOrder = async (
    supplierId: string,
    deliveryDate: string,
    items: OrderItemSnapshot[],
  ) => {
    const id = `${supplierId}__${deliveryDate}`;
    const existing = orders.find((o) => o.id === id);
    const existingExcluded = existing?.excludedProductIds ?? [];
    const excludedSet = new Set(existingExcluded);
    const cleanItems = items.filter((item) => !excludedSet.has(item.productId));

    if (cleanItems.length === 0 && existingExcluded.length === 0) {
      if (existing && existing.status === 'draft') {
        await deleteOrderById(id);
        setOrders((prev) => prev.filter((o) => o.id !== id));
      }
      return;
    }

    const now = Date.now();
    const draftOrder: Order = {
      id,
      supplierId,
      deliveryDate,
      status: 'draft',
      items: cleanItems,
      ...(existingExcluded.length > 0 ? {excludedProductIds: existingExcluded} : {}),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    };

    await putOrder(draftOrder);
    setOrders((prev) => {
      const filtered = prev.filter((o) => o.id !== id);
      return [draftOrder, ...filtered].sort((a, b) =>
        b.deliveryDate.localeCompare(a.deliveryDate),
      );
    });
  };

  const handleSavePendingEdit = async (
    supplierId: string,
    deliveryDate: string,
    quantities: Record<string, string>,
  ) => {
    const id = `${supplierId}__${deliveryDate}`;
    const draft: PendingEditDraft = {
      id,
      supplierId,
      deliveryDate,
      quantities,
      updatedAt: Date.now(),
    };
    await putPendingDraft(draft);
    setDrafts((prev) => [...prev.filter((d) => d.id !== id), draft]);
  };

  const handleClearPendingEdit = async (supplierId: string, deliveryDate: string) => {
    const id = `${supplierId}__${deliveryDate}`;
    await deletePendingDraft(id);
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  const handleConfirmOrder = async (
    supplierId: string,
    deliveryDate: string,
    items: OrderItemSnapshot[],
  ) => {
    const id = `${supplierId}__${deliveryDate}`;
    const existing = orders.find((o) => o.id === id);
    const existingExcluded = existing?.excludedProductIds ?? [];
    const excludedSet = new Set(existingExcluded);
    const cleanItems = items.filter((item) => !excludedSet.has(item.productId));
    const now = Date.now();

    const confirmedOrder: Order = {
      id,
      supplierId,
      deliveryDate,
      status: 'confirmed',
      items: cleanItems,
      ...(existingExcluded.length > 0 ? {excludedProductIds: existingExcluded} : {}),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
      confirmedAt: now,
      exportedAt: existing?.exportedAt,
    };

    await putOrder(confirmedOrder);
    await deletePendingDraft(id);

    setOrders((prev) => {
      const filtered = prev.filter((o) => o.id !== id);
      return [confirmedOrder, ...filtered].sort((a, b) =>
        b.deliveryDate.localeCompare(a.deliveryDate),
      );
    });
    setDrafts((prev) => prev.filter((d) => d.id !== id));
  };

  const handleToggleExcludeProduct = async (
    supplierId: string,
    deliveryDate: string,
    productId: string,
    exclude: boolean,
  ) => {
    const id = `${supplierId}__${deliveryDate}`;
    const existing = orders.find((o) => o.id === id);
    const existingDraft = drafts.find((d) => d.id === id);
    const now = Date.now();

    // Always strip productId from pending edit draft so old quantities can never leak back
    if (existingDraft && productId in existingDraft.quantities) {
      const nextDraftQuantities = {...existingDraft.quantities};
      delete nextDraftQuantities[productId];
      if (Object.keys(nextDraftQuantities).length === 0) {
        await deletePendingDraft(id);
        setDrafts((prev) => prev.filter((d) => d.id !== id));
      } else {
        const updatedDraft: PendingEditDraft = {
          ...existingDraft,
          quantities: nextDraftQuantities,
          updatedAt: now,
        };
        await putPendingDraft(updatedDraft);
        setDrafts((prev) => [...prev.filter((d) => d.id !== id), updatedDraft]);
      }
    }

    const prevExcluded = existing?.excludedProductIds ?? [];
    const nextExcluded = exclude
      ? Array.from(new Set([...prevExcluded, productId]))
      : prevExcluded.filter((eid) => eid !== productId);

    // Strip productId from saved items so hidden products never carry stale quantities or export
    const nextItems = (existing?.items ?? []).filter((item) => item.productId !== productId);

    if (!exclude && (!existing || (existing.status === 'draft' && nextItems.length === 0 && nextExcluded.length === 0))) {
      if (existing) {
        await deleteOrderById(id);
        setOrders((prev) => prev.filter((o) => o.id !== id));
      }
      return;
    }

    const updatedOrder: Order = existing
      ? {
          ...existing,
          items: nextItems,
          excludedProductIds: nextExcluded.length > 0 ? nextExcluded : undefined,
          updatedAt: now,
        }
      : {
          id,
          supplierId,
          deliveryDate,
          status: 'draft',
          items: [],
          excludedProductIds: nextExcluded,
          createdAt: now,
          updatedAt: now,
        };

    await putOrder(updatedOrder);
    setOrders((prev) => {
      const filtered = prev.filter((o) => o.id !== id);
      return [updatedOrder, ...filtered].sort((a, b) =>
        b.deliveryDate.localeCompare(a.deliveryDate),
      );
    });
  };

  const handleCreateSupplier = async (input: {
    name: string;
    language: OrderLanguage;
    contactInfo: string;
    notes: string;
  }): Promise<Supplier> => {
    const now = Date.now();
    const supplier: Supplier = {
      id: createId('sup'),
      name: input.name,
      language: input.language,
      contactInfo: input.contactInfo,
      notes: input.notes,
      messageTemplate: getDefaultMessageTemplate(input.language),
      createdAt: now,
      updatedAt: now,
    };
    await putSupplier(supplier);
    setSuppliers((prev) => [...prev, supplier]);
    if (!selectedSupplierId) {
      setSelectedSupplierId(supplier.id);
    }
    return supplier;
  };

  const handleUpdateSupplier = async (supplier: Supplier) => {
    await putSupplier(supplier);
    setSuppliers((prev) => prev.map((s) => (s.id === supplier.id ? supplier : s)));
  };

  const handleDuplicateSupplier = async (source: Supplier) => {
    const now = Date.now();
    const newSupplierId = createId('sup');
    const newSupplier: Supplier = {
      ...source,
      id: newSupplierId,
      name: `${source.name} (Bản sao)`,
      messageTemplate: {...source.messageTemplate},
      createdAt: now,
      updatedAt: now,
    };

    const sourceCats = categories.filter((c) => c.supplierId === source.id);
    const catIdMap = new Map<string, string>();
    const newCats: Category[] = sourceCats.map((c, idx) => {
      const newCatId = createId('cat');
      catIdMap.set(c.id, newCatId);
      return {
        ...c,
        id: newCatId,
        supplierId: newSupplierId,
        createdAt: now + idx,
      };
    });

    const sourceProds = products.filter((p) => p.supplierId === source.id);
    const prodIdMap = new Map<string, string>();
    const newProds: Product[] = sourceProds.map((p, idx) => {
      const newProdId = createId('prd');
      prodIdMap.set(p.id, newProdId);
      return {
        ...p,
        id: newProdId,
        supplierId: newSupplierId,
        categoryId: p.categoryId ? (catIdMap.get(p.categoryId) ?? null) : null,
        createdAt: now + idx,
      };
    });

    const newImages: ProductImage[] = [];
    for (const img of productImages) {
      const mappedProdId = prodIdMap.get(img.productId);
      if (mappedProdId) {
        newImages.push({
          ...img,
          productId: mappedProdId,
          updatedAt: now,
        });
      }
    }

    await duplicateSupplierData(newSupplier, newCats, newProds, newImages);
    setSuppliers((prev) => [...prev, newSupplier]);
    setCategories((prev) => [...prev, ...newCats]);
    setProducts((prev) => [...prev, ...newProds]);
    if (newImages.length > 0) {
      setProductImages((prev) => [...prev, ...newImages]);
    }
    setSelectedSupplierId(newSupplierId);
  };

  const handleAddCategory = async (supplierId: string, name: string) => {
    const supCats = categories.filter((c) => c.supplierId === supplierId);
    const maxSort = supCats.reduce((max, c) => Math.max(max, c.sortOrder), -1);
    const newCat: Category = {
      id: createId('cat'),
      supplierId,
      name,
      sortOrder: maxSort + 1,
      createdAt: Date.now(),
    };
    await putCategory(newCat);
    setCategories((prev) => [...prev, newCat]);
  };

  const handleUpdateCategory = async (category: Category) => {
    await putCategory(category);
    setCategories((prev) => prev.map((c) => (c.id === category.id ? category : c)));
  };

  const handleReorderCategories = async (updatedCats: Category[]) => {
    await putCategoriesBatch(updatedCats);
    const map = new Map(updatedCats.map((c) => [c.id, c]));
    setCategories((prev) =>
      prev
        .map((c) => map.get(c.id) ?? c)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt),
    );
  };

  const handleAddProduct = async (input: {
    supplierId: string;
    categoryId: string | null;
    name: string;
    unit: string;
    initialImage?: ProcessedImageResult | null;
  }) => {
    const supProds = products.filter((p) => p.supplierId === input.supplierId);
    const maxSort = supProds.reduce((max, p) => Math.max(max, p.sortOrder), -1);
    const now = Date.now();
    const newProd: Product = {
      id: createId('prd'),
      supplierId: input.supplierId,
      categoryId: input.categoryId,
      name: input.name,
      unit: input.unit,
      isActive: true,
      sortOrder: maxSort + 1,
      createdAt: now,
    };
    await putProduct(newProd);
    setProducts((prev) => [...prev, newProd]);

    if (input.initialImage) {
      const imageRecord: ProductImage = {
        productId: newProd.id,
        dataUrl: input.initialImage.dataUrl,
        mimeType: input.initialImage.mimeType,
        width: input.initialImage.width,
        height: input.initialImage.height,
        sizeBytes: input.initialImage.sizeBytes,
        updatedAt: now,
      };
      await putProductImage(imageRecord);
      setProductImages((prev) => [...prev.filter((img) => img.productId !== newProd.id), imageRecord]);
    }
  };

  const handleUpdateProduct = async (product: Product) => {
    await putProduct(product);
    setProducts((prev) => prev.map((p) => (p.id === product.id ? product : p)));
  };

  const handleSaveProductImage = async (
    productId: string,
    processed: ProcessedImageResult,
  ) => {
    const imageRecord: ProductImage = {
      productId,
      dataUrl: processed.dataUrl,
      mimeType: processed.mimeType,
      width: processed.width,
      height: processed.height,
      sizeBytes: processed.sizeBytes,
      updatedAt: Date.now(),
    };
    await putProductImage(imageRecord);
    setProductImages((prev) => [
      ...prev.filter((img) => img.productId !== productId),
      imageRecord,
    ]);
  };

  const handleDeleteProductImage = async (productId: string) => {
    await deleteProductImage(productId);
    setProductImages((prev) => prev.filter((img) => img.productId !== productId));
  };

  const handleOpenExportModal = (supplier: Supplier, ordersToExport: Order[]) => {
    setExportModalState({
      open: true,
      supplier,
      orders: ordersToExport,
    });
  };

  const handleMarkExported = async (orderIds: string[]) => {
    const now = Date.now();
    const idSet = new Set(orderIds);
    const updatedOrders = orders
      .filter((o) => idSet.has(o.id))
      .map((o) => ({
        ...o,
        status: 'exported' as const,
        exportedAt: now,
        updatedAt: now,
      }));

    if (updatedOrders.length === 0) return;
    await putOrdersBatch(updatedOrders);
    const map = new Map(updatedOrders.map((o) => [o.id, o]));
    setOrders((prev) => prev.map((o) => map.get(o.id) ?? o));
  };

  const handleLoadSampleData = async () => {
    const sample = buildSampleCatalog();
    for (const s of sample.suppliers) await putSupplier(s);
    await putCategoriesBatch(sample.categories);
    await putProductsBatch(sample.products);

    setSuppliers((prev) => [...prev, ...sample.suppliers]);
    setCategories((prev) => [...prev, ...sample.categories]);
    setProducts((prev) => [...prev, ...sample.products]);
    setSelectedSupplierId(sample.suppliers[0].id);
    // Never auto-select date
    setSelectedDate(null);
  };

  const handleRestoreBackup = async (payload: BackupPayload) => {
    await restoreFromBackupPayload(payload);
    setSelectedDate(null);
    await loadAll();
  };

  const executeConfirmedAction = async () => {
    if (confirmState.type === 'delete-order') {
      const target = confirmState.order;
      await deleteOrderById(target.id);
      setOrders((prev) => prev.filter((o) => o.id !== target.id));
      setDrafts((prev) => prev.filter((d) => d.id !== target.id));
    } else if (confirmState.type === 'delete-supplier') {
      const target = confirmState.supplier;
      const deletedProductIds = new Set(
        products.filter((p) => p.supplierId === target.id).map((p) => p.id),
      );
      await deleteSupplierCascade(target.id);
      const remaining = suppliers.filter((s) => s.id !== target.id);
      setSuppliers(remaining);
      setCategories((prev) => prev.filter((c) => c.supplierId !== target.id));
      setProducts((prev) => prev.filter((p) => p.supplierId !== target.id));
      setProductImages((prev) => prev.filter((img) => !deletedProductIds.has(img.productId)));
      setOrders((prev) => prev.filter((o) => o.supplierId !== target.id));
      setDrafts((prev) => prev.filter((d) => d.supplierId !== target.id));
      if (selectedSupplierId === target.id) {
        setSelectedSupplierId(remaining[0]?.id ?? null);
        setSelectedDate(null);
      }
    } else if (confirmState.type === 'delete-category') {
      const target = confirmState.category;
      await deleteCategoryAndUnlinkProducts(target.id);
      setCategories((prev) => prev.filter((c) => c.id !== target.id));
      setProducts((prev) =>
        prev.map((p) => (p.categoryId === target.id ? {...p, categoryId: null} : p)),
      );
    } else if (confirmState.type === 'delete-product') {
      const target = confirmState.product;
      await deleteProductById(target.id);
      setProducts((prev) => prev.filter((p) => p.id !== target.id));
      setProductImages((prev) => prev.filter((img) => img.productId !== target.id));
    }

    setConfirmState({type: 'none'});
  };

  const navItems: Array<{id: MainTab; label: string; icon: React.ReactNode}> = [
    {id: 'order', label: 'Đặt hàng', icon: <ShoppingBag className="h-5 w-5" />},
    {id: 'orders', label: 'Đơn hàng', icon: <ClipboardList className="h-5 w-5" />},
    {id: 'suppliers', label: 'Đối tác', icon: <Users className="h-5 w-5" />},
    {id: 'backup', label: 'Sao lưu', icon: <Database className="h-5 w-5" />},
  ];

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar (3-zone contract on desktop, compact 52px on mobile) */}
      <header
        data-app-header
        className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur-md pt-safe"
      >
        <div className="mx-auto flex h-13 lg:h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => setActiveTab('order')}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            Đặt Hàng Nhanh
          </button>

          <nav className="hidden lg:flex items-center gap-6" aria-label="Điều hướng chính">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                    isActive
                      ? 'border-emerald-700 text-emerald-800'
                      : 'border-transparent text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton compact />
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-5 pb-24 lg:pb-10"
        style={
          viewport.isKeyboardOpen
            ? {paddingBottom: `${viewport.keyboardHeight + 36}px`}
            : undefined
        }
      >
        {loading ? (
          <div className="py-16 text-center text-sm text-slate-500">
            Đang tải dữ liệu trên thiết bị...
          </div>
        ) : loadError ? (
          <div className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
            <p className="text-sm font-semibold text-rose-900">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadAll()}
              className="mt-4 min-h-[44px] rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white"
            >
              Thử lại
            </button>
          </div>
        ) : (
          <>
            {activeTab === 'order' && (
              <OrderingView
                suppliers={suppliers}
                categories={categories}
                products={products}
                productImages={productImages}
                orders={orders}
                drafts={drafts}
                selectedSupplierId={selectedSupplierId}
                selectedDate={selectedDate}
                onSelectSupplier={handleSelectSupplierInOrder}
                onSelectDate={setSelectedDate}
                onSaveDraftOrder={handleSaveDraftOrder}
                onSavePendingEdit={handleSavePendingEdit}
                onClearPendingEdit={handleClearPendingEdit}
                onConfirmOrder={handleConfirmOrder}
                onToggleExcludeProduct={handleToggleExcludeProduct}
                onDeleteOrder={(order) => setConfirmState({type: 'delete-order', order})}
                onOpenExportModal={handleOpenExportModal}
                onGoToSuppliers={() => setActiveTab('suppliers')}
                onLoadSampleData={handleLoadSampleData}
              />
            )}

            {activeTab === 'orders' && (
              <OrdersView
                suppliers={suppliers}
                orders={orders}
                onEditOrder={(supId, deliveryDate) => {
                  setSelectedSupplierId(supId);
                  setSelectedDate(deliveryDate);
                  setActiveTab('order');
                }}
                onDeleteOrder={(order) => setConfirmState({type: 'delete-order', order})}
                onOpenExportModal={handleOpenExportModal}
              />
            )}

            {activeTab === 'suppliers' && (
              <SuppliersView
                suppliers={suppliers}
                categories={categories}
                products={products}
                productImages={productImages}
                orders={orders}
                activeSupplierId={selectedSupplierId}
                onSelectSupplier={setSelectedSupplierId}
                onCreateSupplier={handleCreateSupplier}
                onUpdateSupplier={handleUpdateSupplier}
                onDeleteSupplier={(supplier) =>
                  setConfirmState({type: 'delete-supplier', supplier})
                }
                onDuplicateSupplier={handleDuplicateSupplier}
                onAddCategory={handleAddCategory}
                onUpdateCategory={handleUpdateCategory}
                onReorderCategories={handleReorderCategories}
                onDeleteCategory={(category) =>
                  setConfirmState({type: 'delete-category', category})
                }
                onAddProduct={handleAddProduct}
                onUpdateProduct={handleUpdateProduct}
                onDeleteProduct={(product, usedCount) =>
                  setConfirmState({type: 'delete-product', product, usedCount})
                }
                onSaveProductImage={handleSaveProductImage}
                onDeleteProductImage={handleDeleteProductImage}
              />
            )}

            {activeTab === 'backup' && (
              <BackupView
                suppliers={suppliers}
                categories={categories}
                products={products}
                orders={orders}
                productImages={productImages}
                onRestoreBackup={handleRestoreBackup}
              />
            )}
          </>
        )}
      </main>

      {/* Mobile Fixed Bottom Tab Bar — hidden while iOS virtual keyboard is open so it never covers inputs or action buttons */}
      {!viewport.isKeyboardOpen && (
        <nav
          data-app-bottom-nav
          className="lg:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md pb-safe"
          aria-label="Thanh điều hướng dưới"
        >
          <div className="grid grid-cols-4 h-16 items-center">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex flex-col items-center justify-center h-full min-h-[44px] transition-colors ${
                    isActive ? 'text-emerald-700' : 'text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {item.icon}
                  <span className="mt-1 text-[11px] font-semibold tracking-tight whitespace-nowrap">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}

      <OfflineIndicator />

      <ExportMessageModal
        open={exportModalState.open}
        supplier={exportModalState.supplier}
        orders={exportModalState.orders}
        onClose={() => setExportModalState({open: false, supplier: null, orders: []})}
        onMarkExported={handleMarkExported}
      />

      <ConfirmDialog
        open={confirmState.type !== 'none'}
        destructive
        title={
          confirmState.type === 'delete-order'
            ? `Xóa đơn ngày ${formatShortVNDate(confirmState.order.deliveryDate)}?`
            : confirmState.type === 'delete-supplier'
              ? `Xóa đối tác "${confirmState.supplier.name}"?`
              : confirmState.type === 'delete-category'
                ? `Xóa nhóm hàng "${confirmState.category.name}"?`
                : confirmState.type === 'delete-product'
                  ? `Xóa sản phẩm "${confirmState.product.name}"?`
                  : ''
        }
        description={
          confirmState.type === 'delete-order'
            ? 'Đơn hàng của ngày này sẽ bị xóa vĩnh viễn khỏi thiết bị.'
            : confirmState.type === 'delete-supplier'
              ? 'Toàn bộ nhóm hàng, sản phẩm và đơn hàng của đối tác này cũng sẽ bị xóa.'
              : confirmState.type === 'delete-category'
                ? 'Các sản phẩm trong nhóm sẽ chuyển thành "Chưa phân nhóm". Dữ liệu các đơn hàng cũ vẫn được giữ nguyên.'
                : confirmState.type === 'delete-product'
                  ? confirmState.usedCount > 0
                    ? `Sản phẩm này đã từng xuất hiện trong ${confirmState.usedCount} đơn hàng. Khuyến nghị dùng chức năng "Ẩn" thay vì xóa. Nếu xóa khỏi danh mục, lịch sử các đơn hàng cũ vẫn được bảo toàn.`
                    : 'Sản phẩm sẽ bị xóa khỏi danh sách của đối tác.'
                  : ''
        }
        confirmLabel="Xác nhận xóa"
        onConfirm={() => void executeConfirmedAction()}
        onCancel={() => setConfirmState({type: 'none'})}
      />
    </div>
  );
}
