import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Eye,
  EyeOff,
  FileText,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import type {
  Category,
  Order,
  OrderItemSnapshot,
  PendingEditDraft,
  Product,
  ProductImage,
  Supplier,
} from '../types/models';
import {
  formatCompactVNDate,
  formatShortVNDate,
  formatVNWeekdayAndDate,
  getQuickDateOptions,
} from '../utils/dateUtils';
import {formatQuantityNumber, getVisibleOrderItems} from '../utils/messageFormatter';
import {ImagePreviewModal} from './ImagePreviewModal';

interface OrderingViewProps {
  suppliers: Supplier[];
  categories: Category[];
  products: Product[];
  productImages: ProductImage[];
  orders: Order[];
  drafts: PendingEditDraft[];
  selectedSupplierId: string | null;
  selectedDate: string | null;
  onSelectSupplier: (supplierId: string) => void;
  onSelectDate: (dateISO: string | null) => void;
  onSaveDraftOrder: (
    supplierId: string,
    deliveryDate: string,
    items: OrderItemSnapshot[],
  ) => Promise<void>;
  onSavePendingEdit: (
    supplierId: string,
    deliveryDate: string,
    quantities: Record<string, string>,
  ) => Promise<void>;
  onClearPendingEdit: (supplierId: string, deliveryDate: string) => Promise<void>;
  onConfirmOrder: (
    supplierId: string,
    deliveryDate: string,
    items: OrderItemSnapshot[],
  ) => Promise<void>;
  onToggleExcludeProduct: (
    supplierId: string,
    deliveryDate: string,
    productId: string,
    exclude: boolean,
  ) => Promise<void>;
  onDeleteOrder: (order: Order) => void;
  onOpenExportModal: (supplier: Supplier, ordersToExport: Order[]) => void;
  onGoToSuppliers: () => void;
  onLoadSampleData: () => Promise<void>;
}

function parseQuantityInput(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return 0;
  const num = Number(normalized);
  if (!Number.isFinite(num) || num <= 0) return 0;
  return Number(num.toFixed(3));
}

function formatStatusLabel(status: Order['status']): string {
  if (status === 'exported') return 'Đã xuất tin nhắn';
  if (status === 'confirmed') return 'Đã xác nhận';
  return 'Đang soạn';
}

export const OrderingView: React.FC<OrderingViewProps> = ({
  suppliers,
  categories,
  products,
  productImages,
  orders,
  drafts,
  selectedSupplierId,
  selectedDate,
  onSelectSupplier,
  onSelectDate,
  onSaveDraftOrder,
  onSavePendingEdit,
  onClearPendingEdit,
  onConfirmOrder,
  onToggleExcludeProduct,
  onDeleteOrder,
  onOpenExportModal,
  onGoToSuppliers,
  onLoadSampleData,
}) => {
  const dateStripRef = useRef<HTMLDivElement | null>(null);

  const imageByProductId = useMemo(() => {
    const map = new Map<string, ProductImage>();
    for (const img of productImages) {
      map.set(img.productId, img);
    }
    return map;
  }, [productImages]);

  const [previewTarget, setPreviewTarget] = useState<{
    productName: string;
    unit: string;
    image: ProductImage;
  } | null>(null);

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.id === selectedSupplierId) ?? null,
    [suppliers, selectedSupplierId],
  );

  const supplierCategories = useMemo(
    () =>
      categories
        .filter((c) => c.supplierId === selectedSupplierId)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt),
    [categories, selectedSupplierId],
  );

  const supplierProducts = useMemo(
    () =>
      products
        .filter((p) => p.supplierId === selectedSupplierId)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt),
    [products, selectedSupplierId],
  );

  const activeProducts = useMemo(
    () => supplierProducts.filter((p) => p.isActive),
    [supplierProducts],
  );

  const supplierOrders = useMemo(
    () => orders.filter((o) => o.supplierId === selectedSupplierId),
    [orders, selectedSupplierId],
  );

  const exportableSupplierOrders = useMemo(
    () =>
      supplierOrders
        .filter((o) => o.status !== 'draft' && getVisibleOrderItems(o).length > 0)
        .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate)),
    [supplierOrders],
  );

  const orderByDate = useMemo(() => {
    const map = new Map<string, Order>();
    for (const o of supplierOrders) {
      map.set(o.deliveryDate, o);
    }
    return map;
  }, [supplierOrders]);

  const currentOrder = useMemo(
    () => (selectedDate ? orderByDate.get(selectedDate) ?? null : null),
    [orderByDate, selectedDate],
  );

  const excludedIdSet = useMemo(
    () => new Set(currentOrder?.excludedProductIds ?? []),
    [currentOrder?.excludedProductIds],
  );

  const currentPendingDraft = useMemo(() => {
    if (!selectedSupplierId || !selectedDate) return null;
    const key = `${selectedSupplierId}__${selectedDate}`;
    return drafts.find((d) => d.id === key) ?? null;
  }, [drafts, selectedSupplierId, selectedDate]);

  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [searchQuery, setSearchQuery] = useState('');
  const [isExcludedOpen, setIsExcludedOpen] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    message: string;
    confirmedDate?: string;
  } | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Collapse excluded section when switching supplier or delivery date
  useEffect(() => {
    setIsExcludedOpen(false);
  }, [selectedSupplierId, selectedDate]);

  // Sync input quantities whenever supplier or selectedDate changes
  useEffect(() => {
    setFeedbackBanner(null);
    if (!selectedSupplierId || !selectedDate) {
      setQuantities({});
      return;
    }

    const excludedSet = new Set(currentOrder?.excludedProductIds ?? []);

    if (currentPendingDraft) {
      const sanitized: Record<string, string> = {};
      for (const [prodId, qtyVal] of Object.entries(currentPendingDraft.quantities)) {
        if (!excludedSet.has(prodId)) {
          sanitized[prodId] = qtyVal;
        }
      }
      setQuantities(sanitized);
      return;
    }

    if (currentOrder) {
      const next: Record<string, string> = {};
      for (const item of currentOrder.items) {
        if (!excludedSet.has(item.productId) && item.quantity > 0) {
          next[item.productId] = formatQuantityNumber(item.quantity);
        }
      }
      setQuantities(next);
      return;
    }

    // New date without order -> ALL quantity inputs must be blank (Requirement 3.3 / T03 / T04)
    setQuantities({});
  }, [selectedSupplierId, selectedDate, currentOrder?.id, currentOrder?.updatedAt]);

  const quickDates = useMemo(() => getQuickDateOptions(7), []);

  // Extra dates that already have orders for this supplier beyond the quick 7-day strip
  const extraOrderDates = useMemo(() => {
    const quickSet = new Set(quickDates.map((d) => d.iso));
    return supplierOrders
      .filter((o) => !quickSet.has(o.deliveryDate))
      .sort((a, b) => a.deliveryDate.localeCompare(b.deliveryDate));
  }, [quickDates, supplierOrders]);

  const categoryNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of supplierCategories) {
      map.set(c.id, c.name);
    }
    return map;
  }, [supplierCategories]);

  // Historical items in currentOrder whose product is no longer active or was deleted
  const historicalExtraItems = useMemo(() => {
    if (!currentOrder) return [];
    const activeIds = new Set(activeProducts.map((p) => p.id));
    return currentOrder.items.filter(
      (item) => !activeIds.has(item.productId) && !excludedIdSet.has(item.productId),
    );
  }, [currentOrder, activeProducts, excludedIdSet]);

  const visibleActiveProducts = useMemo(
    () => activeProducts.filter((p) => !excludedIdSet.has(p.id)),
    [activeProducts, excludedIdSet],
  );

  const excludedActiveProducts = useMemo(
    () => activeProducts.filter((p) => excludedIdSet.has(p.id)),
    [activeProducts, excludedIdSet],
  );

  const filteredActiveProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return visibleActiveProducts;
    return visibleActiveProducts.filter((p) => p.name.toLowerCase().includes(q));
  }, [visibleActiveProducts, searchQuery]);

  const groupedProducts = useMemo(() => {
    const groups: Array<{id: string; name: string; items: Product[]}> = [];
    const byCat = new Map<string, Product[]>();

    for (const prod of filteredActiveProducts) {
      const key = prod.categoryId && categoryNameMap.has(prod.categoryId) ? prod.categoryId : '__uncategorized__';
      const arr = byCat.get(key) ?? [];
      arr.push(prod);
      byCat.set(key, arr);
    }

    for (const cat of supplierCategories) {
      const items = byCat.get(cat.id);
      if (items && items.length > 0) {
        groups.push({id: cat.id, name: cat.name, items});
      }
    }

    const uncategorized = byCat.get('__uncategorized__');
    if (uncategorized && uncategorized.length > 0) {
      groups.push({
        id: '__uncategorized__',
        name: supplierCategories.length > 0 ? 'Chưa phân nhóm' : 'Danh sách sản phẩm',
        items: uncategorized,
      });
    }

    return groups;
  }, [filteredActiveProducts, supplierCategories, categoryNameMap]);

  const buildOrderItemsFromQuantities = (qtyMap: Record<string, string>): OrderItemSnapshot[] => {
    const items: OrderItemSnapshot[] = [];
    const seenIds = new Set<string>();

    for (const prod of activeProducts) {
      if (excludedIdSet.has(prod.id)) continue;
      const qty = parseQuantityInput(qtyMap[prod.id] ?? '');
      if (qty > 0) {
        seenIds.add(prod.id);
        items.push({
          productId: prod.id,
          productName: prod.name,
          unit: prod.unit,
          categoryName: prod.categoryId ? (categoryNameMap.get(prod.categoryId) ?? '') : '',
          quantity: qty,
        });
      }
    }

    for (const hist of historicalExtraItems) {
      if (seenIds.has(hist.productId)) continue;
      const qty = parseQuantityInput(qtyMap[hist.productId] ?? '');
      if (qty > 0) {
        items.push({
          ...hist,
          quantity: qty,
        });
      }
    }

    return items;
  };

  const handleQuantityChange = (productId: string, rawValue: string) => {
    // Allow digits, dot, comma only
    const cleaned = rawValue.replace(/[^0-9.,]/g, '');
    const nextQuantities = {...quantities};
    if (cleaned === '') {
      delete nextQuantities[productId];
    } else {
      nextQuantities[productId] = cleaned;
    }
    setQuantities(nextQuantities);
    setFeedbackBanner(null);

    if (!selectedSupplierId || !selectedDate) return;

    const items = buildOrderItemsFromQuantities(nextQuantities);
    if (!currentOrder || currentOrder.status === 'draft') {
      // Auto-save draft order immediately in IndexedDB so switching dates/closing never loses work
      void onSaveDraftOrder(selectedSupplierId, selectedDate, items);
    } else {
      // Confirmed/exported order: keep pending edit buffer in IndexedDB until user taps Confirm
      void onSavePendingEdit(selectedSupplierId, selectedDate, nextQuantities);
    }
  };

  const handleHideProductForDate = (productId: string) => {
    if (!selectedSupplierId || !selectedDate) return;
    setQuantities((prev) => {
      if (!(productId in prev)) return prev;
      const next = {...prev};
      delete next[productId];
      return next;
    });
    setFeedbackBanner(null);
    void onToggleExcludeProduct(selectedSupplierId, selectedDate, productId, true);
  };

  const handleRestoreProductForDate = (productId: string) => {
    if (!selectedSupplierId || !selectedDate) return;
    // Restored product MUST start with blank quantity (never restore previous quantity)
    setQuantities((prev) => {
      if (!(productId in prev)) return prev;
      const next = {...prev};
      delete next[productId];
      return next;
    });
    setFeedbackBanner(null);
    void onToggleExcludeProduct(selectedSupplierId, selectedDate, productId, false);
  };

  const hasUnsavedChangesOnConfirmed = useMemo(() => {
    if (!currentOrder || currentOrder.status === 'draft') return false;
    const savedMap: Record<string, number> = {};
    for (const item of currentOrder.items) {
      if (!excludedIdSet.has(item.productId)) {
        savedMap[item.productId] = item.quantity;
      }
    }
    const allIds = new Set([...Object.keys(savedMap), ...Object.keys(quantities)]);
    for (const id of allIds) {
      if (excludedIdSet.has(id)) continue;
      const currQty = parseQuantityInput(quantities[id] ?? '');
      const savedQty = savedMap[id] ?? 0;
      if (currQty !== savedQty) return true;
    }
    return false;
  }, [currentOrder, quantities, excludedIdSet]);

  const selectedItemsCount = useMemo(() => {
    let count = 0;
    for (const [prodId, val] of Object.entries(quantities)) {
      if (!excludedIdSet.has(prodId) && parseQuantityInput(val) > 0) count++;
    }
    return count;
  }, [quantities, excludedIdSet]);

  const handleRevertPendingChanges = async () => {
    if (!selectedSupplierId || !selectedDate || !currentOrder) return;
    await onClearPendingEdit(selectedSupplierId, selectedDate);
    const restored: Record<string, string> = {};
    for (const item of currentOrder.items) {
      if (item.quantity > 0) restored[item.productId] = formatQuantityNumber(item.quantity);
    }
    setQuantities(restored);
    setFeedbackBanner(null);
  };

  const handleConfirm = async () => {
    if (!selectedSupplierId || !selectedDate) return;
    const items = buildOrderItemsFromQuantities(quantities);
    if (items.length === 0) {
      setFeedbackBanner({
        type: 'error',
        message: 'Chưa có sản phẩm nào được nhập số lượng. Hãy nhập ít nhất 1 sản phẩm để xác nhận.',
      });
      return;
    }

    setIsSaving(true);
    try {
      await onConfirmOrder(selectedSupplierId, selectedDate, items);
      setFeedbackBanner({
        type: 'success',
        message: `Đã lưu và xác nhận đơn ngày ${formatShortVNDate(selectedDate)} (${items.length} sản phẩm).`,
        confirmedDate: selectedDate,
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handlePickNextDate = () => {
    onSelectDate(null);
    setFeedbackBanner(null);
    dateStripRef.current?.scrollIntoView({behavior: 'smooth', block: 'center'});
  };

  if (suppliers.length === 0) {
    return (
      <div className="mx-auto max-w-xl py-8 px-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
            <Users className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-xl font-bold text-slate-900">
            Chưa có đối tác cung cấp
          </h2>
          <p className="mt-2 text-sm text-slate-600 leading-relaxed">
            Thêm đối tác đầu tiên cùng danh sách sản phẩm để bắt đầu đặt hàng nhanh theo từng ngày giao.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row justify-center gap-3">
            <button
              type="button"
              onClick={onGoToSuppliers}
              className="min-h-[48px] rounded-xl bg-emerald-700 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
            >
              Thêm đối tác mới
            </button>
            <button
              type="button"
              onClick={() => void onLoadSampleData()}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-800 hover:bg-slate-50 transition-colors"
            >
              <Sparkles className="h-4 w-4 text-emerald-700" />
              <span>Dùng danh mục mẫu (Việt & Séc)</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Desktop Sidebar / Mobile Supplier Selector */}
      <aside className="lg:col-span-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-700">
            1. Chọn đối tác
          </h2>
          <button
            type="button"
            onClick={onGoToSuppliers}
            className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 py-1 px-2 -mr-2"
          >
            Quản lý đối tác
          </button>
        </div>

        {/* Mobile horizontal chip selector + Desktop vertical list */}
        <div className="flex lg:flex-col gap-2 overflow-x-auto pb-1 lg:pb-0 no-scrollbar">
          {suppliers.map((sup) => {
            const isSelected = sup.id === selectedSupplierId;
            const supConfirmedCount = orders.filter(
              (o) => o.supplierId === sup.id && o.status !== 'draft',
            ).length;
            const supProdCount = products.filter((p) => p.supplierId === sup.id && p.isActive).length;

            return (
              <button
                key={sup.id}
                type="button"
                onClick={() => onSelectSupplier(sup.id)}
                className={`min-h-[48px] shrink-0 lg:w-full text-left rounded-2xl border px-4 py-3 transition-colors ${
                  isSelected
                    ? 'border-emerald-700 bg-emerald-50/70 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-sm truncate">{sup.name}</span>
                  {isSelected && (
                    <Check className="h-4 w-4 shrink-0 text-emerald-700" />
                  )}
                </div>
                <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap">
                  <span>{sup.language === 'cs' ? 'Tiếng Séc' : 'Tiếng Việt'}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{supProdCount} món</span>
                  {supConfirmedCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums text-emerald-700 font-medium">
                        {supConfirmedCount} đơn
                      </span>
                    </>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {selectedSupplier && (selectedSupplier.contactInfo || selectedSupplier.notes) && (
          <div className="hidden lg:block rounded-2xl border border-slate-200 bg-white p-4 text-xs text-slate-600 space-y-1.5">
            {selectedSupplier.contactInfo && (
              <p className="font-medium text-slate-800">{selectedSupplier.contactInfo}</p>
            )}
            {selectedSupplier.notes && <p className="leading-relaxed">{selectedSupplier.notes}</p>}
          </div>
        )}
      </aside>

      {/* Main Ordering Workspace */}
      <section className="lg:col-span-8 space-y-5">
        {!selectedSupplier ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-base font-semibold text-slate-900">
              Chọn một đối tác để bắt đầu đặt hàng
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Mỗi đối tác có danh sách sản phẩm và mẫu tin nhắn riêng.
            </p>
          </div>
        ) : (
          <>
            {/* Step 2: Date Picker Section (Never auto-selected!) */}
            <div
              ref={dateStripRef}
              className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-slate-900">
                    2. Chọn ngày giao hàng · {selectedSupplier.name}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {selectedDate
                      ? `Đang mở ngày ${formatVNWeekdayAndDate(selectedDate)}`
                      : 'Chưa chọn ngày — chạm một ngày bên dưới để mở danh sách hàng'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {exportableSupplierOrders.length >= 2 && (
                    <button
                      type="button"
                      onClick={() =>
                        onOpenExportModal(selectedSupplier, exportableSupplierOrders)
                      }
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-emerald-700 bg-emerald-50/70 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100/70 transition-colors whitespace-nowrap"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Gộp {exportableSupplierOrders.length} ngày</span>
                    </button>
                  )}

                  {/* Native calendar picker overlay for reliable iPhone Safari & desktop opening */}
                  <label className="relative inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 transition-colors whitespace-nowrap">
                    <Calendar className="h-4 w-4 text-emerald-700" />
                    <span>Chọn lịch</span>
                    <input
                      type="date"
                      aria-label="Chọn ngày giao hàng bằng lịch"
                      value={selectedDate ?? ''}
                      onChange={(e) => {
                        if (e.target.value) {
                          onSelectDate(e.target.value);
                        }
                      }}
                      className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                    />
                  </label>
                </div>
              </div>

              {/* Quick date buttons */}
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {quickDates.map((d) => {
                  const isActive = selectedDate === d.iso;
                  const existing = orderByDate.get(d.iso);
                  return (
                    <button
                      key={d.iso}
                      type="button"
                      onClick={() => onSelectDate(d.iso)}
                      className={`min-h-[68px] min-w-[74px] shrink-0 flex flex-col items-center justify-center rounded-xl border px-3 py-2 transition-colors ${
                        isActive
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : existing && existing.status !== 'draft'
                            ? 'border-emerald-200 bg-emerald-50/60 text-slate-900 hover:border-emerald-400'
                            : 'border-slate-200 bg-slate-50/70 text-slate-800 hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <span
                        className={`text-[11px] font-medium ${
                          isActive ? 'text-emerald-100' : 'text-slate-500'
                        }`}
                      >
                        {d.relativeLabel ?? d.labelTop}
                      </span>
                      <span className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                        {d.dayNum}/{d.monthLabel}
                      </span>
                      {existing && (
                        <span
                          className={`mt-0.5 text-[10px] font-semibold ${
                            isActive
                              ? 'text-white'
                              : existing.status === 'draft'
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {existing.status === 'draft'
                            ? existing.items.length === 0 && (existing.excludedProductIds?.length ?? 0) > 0
                              ? `Ẩn ${existing.excludedProductIds!.length}`
                              : 'Nháp'
                            : existing.status === 'exported'
                              ? 'Đã xuất'
                              : 'Đã lưu'}
                        </span>
                      )}
                    </button>
                  );
                })}

                {/* Also show any extra dates that already have orders */}
                {extraOrderDates.map((o) => {
                  const isActive = selectedDate === o.deliveryDate;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() => onSelectDate(o.deliveryDate)}
                      className={`min-h-[68px] min-w-[78px] shrink-0 flex flex-col items-center justify-center rounded-xl border px-3 py-2 transition-colors ${
                        isActive
                          ? 'border-emerald-700 bg-emerald-700 text-white'
                          : 'border-emerald-200 bg-emerald-50/60 text-slate-900 hover:border-emerald-400'
                      }`}
                    >
                      <span
                        className={`text-[11px] font-medium ${
                          isActive ? 'text-emerald-100' : 'text-slate-500'
                        }`}
                      >
                        Ngày khác
                      </span>
                      <span className="mt-0.5 font-mono text-sm font-bold tabular-nums">
                        {formatCompactVNDate(o.deliveryDate)}
                      </span>
                      <span
                        className={`mt-0.5 text-[10px] font-semibold ${
                          isActive ? 'text-white' : 'text-emerald-700'
                        }`}
                      >
                        {o.status === 'draft' ? 'Nháp' : 'Đã lưu'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* If selectedDate is an arbitrary calendar date not in quickDates/extraOrderDates, display it clearly */}
              {selectedDate &&
                !quickDates.some((d) => d.iso === selectedDate) &&
                !extraOrderDates.some((o) => o.deliveryDate === selectedDate) && (
                  <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/60 px-3.5 py-2 text-xs font-medium text-emerald-900">
                    <span>Đang chọn ngày từ lịch: {formatVNWeekdayAndDate(selectedDate)}</span>
                    <button
                      type="button"
                      onClick={() => onSelectDate(null)}
                      className="text-emerald-700 hover:text-emerald-900 font-semibold py-1 px-2"
                    >
                      Đổi ngày
                    </button>
                  </div>
                )}
            </div>

            {/* Step 3: Product List — Automatically appears immediately when selectedDate is chosen */}
            {!selectedDate ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white/80 p-8 text-center">
                <Calendar className="mx-auto h-7 w-7 text-slate-400" />
                <p className="mt-3 text-base font-semibold text-slate-900">
                  Hãy chọn ngày giao hàng ở trên
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Ngay khi bạn chọn ngày, toàn bộ danh sách sản phẩm của {selectedSupplier.name} sẽ tự động hiện ra.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                {/* Order header summary bar */}
                <div className="border-b border-slate-200 bg-slate-50/70 px-4 sm:px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-base font-bold text-slate-900">
                        Đơn ngày {formatShortVNDate(selectedDate)}
                      </h3>
                      <span className="text-xs text-slate-500">·</span>
                      {currentOrder ? (
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${
                            currentOrder.status === 'draft'
                              ? 'text-amber-700'
                              : 'text-emerald-700'
                          }`}
                        >
                          {currentOrder.status !== 'draft' && (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          {formatStatusLabel(currentOrder.status)}
                        </span>
                      ) : (
                        <span className="text-xs font-medium text-slate-500">Ngày mới</span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                      Đã nhập {selectedItemsCount} sản phẩm
                      {hasUnsavedChangesOnConfirmed && (
                        <span className="text-amber-700 font-semibold">
                          {' '}
                          · Có thay đổi chưa xác nhận
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {hasUnsavedChangesOnConfirmed && (
                      <button
                        type="button"
                        onClick={() => void handleRevertPendingChanges()}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Hủy sửa</span>
                      </button>
                    )}

                    {currentOrder &&
                      currentOrder.status !== 'draft' &&
                      getVisibleOrderItems(currentOrder).length > 0 &&
                      !hasUnsavedChangesOnConfirmed && (
                        <button
                          type="button"
                          onClick={() => onOpenExportModal(selectedSupplier, [currentOrder])}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-700 bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
                        >
                          <Send className="h-3.5 w-3.5" />
                          <span>Xuất tin nhắn</span>
                        </button>
                      )}

                    {currentOrder && (
                      <button
                        type="button"
                        onClick={() => onDeleteOrder(currentOrder)}
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                        aria-label="Xóa đơn ngày này"
                        title="Xóa đơn ngày này"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Search filter when catalog is long */}
                {activeProducts.length > 6 && (
                  <div className="border-b border-slate-100 px-4 sm:px-5 py-2.5">
                    <div className="relative">
                      <input
                        type="search"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Tìm nhanh tên sản phẩm..."
                        className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3.5 pr-10 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:bg-white focus:outline-none"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          onClick={() => setSearchQuery('')}
                          className="absolute right-1.5 top-1/2 -translate-y-1/2 flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:text-slate-700"
                          aria-label="Xóa tìm kiếm"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* Product List */}
                {activeProducts.length === 0 && historicalExtraItems.length === 0 ? (
                  <div className="p-8 text-center">
                    <p className="text-sm font-semibold text-slate-800">
                      Đối tác này chưa có sản phẩm nào
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Vào mục Đối tác để thêm sản phẩm và nhóm hàng cho {selectedSupplier.name}.
                    </p>
                    <button
                      type="button"
                      onClick={onGoToSuppliers}
                      className="mt-4 min-h-[44px] rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                    >
                      Thêm sản phẩm ngay
                    </button>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {groupedProducts.length === 0 && historicalExtraItems.length === 0 && (
                      <div className="px-4 sm:px-5 py-8 text-center text-sm text-slate-500">
                        {searchQuery.trim()
                          ? 'Không tìm thấy sản phẩm nào khớp với từ khóa.'
                          : 'Tất cả sản phẩm đang nằm trong mục “Mặt hàng không đặt” bên dưới.'}
                      </div>
                    )}

                    {groupedProducts.map((group) => (
                      <div key={group.id}>
                        <div className="bg-slate-50/80 px-4 sm:px-5 py-2 border-b border-slate-100">
                          <h4 className="text-xs font-semibold text-slate-600">{group.name}</h4>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {group.items.map((product) => {
                            const val = quantities[product.id] ?? '';
                            const hasVal = parseQuantityInput(val) > 0;
                            const prodImage = imageByProductId.get(product.id);
                            return (
                              <div
                                key={product.id}
                                className={`flex items-center justify-between gap-2 px-4 sm:px-5 py-2.5 min-h-[60px] transition-colors ${
                                  hasVal ? 'bg-emerald-50/40' : 'bg-white'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                  {prodImage && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewTarget({
                                          productName: product.name,
                                          unit: product.unit,
                                          image: prodImage,
                                        })
                                      }
                                      className="h-11 w-11 sm:h-12 sm:w-12 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-600 active:scale-95 transition-transform"
                                      aria-label={`Xem ảnh ${product.name}`}
                                      title="Chạm để xem ảnh lớn hơn"
                                    >
                                      <img
                                        src={prodImage.dataUrl}
                                        alt={product.name}
                                        className="h-full w-full object-cover"
                                      />
                                    </button>
                                  )}
                                  <label
                                    htmlFor={`qty-${product.id}`}
                                    className="min-w-0 flex-1 cursor-pointer py-1"
                                  >
                                    <div className="text-sm sm:text-base font-medium text-slate-900 leading-snug">
                                      {product.name}
                                    </div>
                                    <div className="text-xs text-slate-500 mt-0.5">
                                      Đơn vị: {product.unit}
                                    </div>
                                  </label>
                                </div>

                                <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                                  <div className="relative flex items-center">
                                    <input
                                      id={`qty-${product.id}`}
                                      type="text"
                                      inputMode="decimal"
                                      enterKeyHint="next"
                                      autoComplete="off"
                                      value={val}
                                      onChange={(e) =>
                                        handleQuantityChange(product.id, e.target.value)
                                      }
                                      placeholder="Trống"
                                      aria-label={`Số lượng ${product.name} (${product.unit})`}
                                      className={`scroll-my-20 w-20 sm:w-28 min-h-[44px] rounded-xl border px-2.5 sm:px-3 py-2 text-right font-mono text-base font-semibold tabular-nums transition-colors focus:outline-none ${
                                        hasVal
                                          ? 'border-emerald-600 bg-white text-emerald-900 focus:border-emerald-700'
                                          : 'border-slate-300 bg-slate-50 text-slate-900 placeholder:text-slate-400 placeholder:font-sans placeholder:text-xs placeholder:font-normal focus:border-emerald-700 focus:bg-white'
                                      }`}
                                    />
                                  </div>
                                  <span className="w-9 sm:w-11 text-xs font-medium text-slate-500 truncate">
                                    {product.unit}
                                  </span>
                                  {val !== '' && (
                                    <button
                                      type="button"
                                      onClick={() => handleQuantityChange(product.id, '')}
                                      className="flex h-10 w-9 sm:w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                      aria-label={`Xóa số lượng ${product.name}`}
                                      title="Xóa số lượng"
                                    >
                                      <X className="h-4 w-4" />
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleHideProductForDate(product.id)}
                                    className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                                    aria-label={`Ẩn ${product.name} trong ngày này`}
                                    title="Không đặt hôm nay (ẩn mặt hàng)"
                                  >
                                    <EyeOff className="h-4 w-4" />
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}

                    {/* Historical items preserved even if hidden/removed from catalog (Section 13) */}
                    {historicalExtraItems.length > 0 && (
                      <div>
                        <div className="bg-amber-50/70 px-4 sm:px-5 py-2 border-b border-amber-100">
                          <h4 className="text-xs font-semibold text-amber-800">
                            Sản phẩm trong đơn cũ (đã ẩn hoặc xóa khỏi danh mục)
                          </h4>
                        </div>
                        <div className="divide-y divide-slate-100">
                          {historicalExtraItems.map((hist) => {
                            const val = quantities[hist.productId] ?? '';
                            const hasVal = parseQuantityInput(val) > 0;
                            const histImage = imageByProductId.get(hist.productId);
                            return (
                              <div
                                key={hist.productId}
                                className={`flex items-center justify-between gap-2.5 px-4 sm:px-5 py-2.5 min-h-[60px] ${
                                  hasVal ? 'bg-amber-50/30' : 'bg-white'
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                  {histImage && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setPreviewTarget({
                                          productName: hist.productName,
                                          unit: hist.unit,
                                          image: histImage,
                                        })
                                      }
                                      className="h-11 w-11 sm:h-12 sm:w-12 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-600 active:scale-95 transition-transform"
                                      aria-label={`Xem ảnh ${hist.productName}`}
                                      title="Chạm để xem ảnh lớn hơn"
                                    >
                                      <img
                                        src={histImage.dataUrl}
                                        alt={hist.productName}
                                        className="h-full w-full object-cover"
                                      />
                                    </button>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <div className="text-sm font-medium text-slate-900">
                                      {hist.productName}
                                    </div>
                                    <div className="text-xs text-slate-500 mt-0.5">
                                      Đơn vị lưu lịch sử: {hist.unit}
                                    </div>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <input
                                    type="text"
                                    inputMode="decimal"
                                    value={val}
                                    onChange={(e) =>
                                      handleQuantityChange(hist.productId, e.target.value)
                                    }
                                    placeholder="Trống"
                                    className="scroll-my-20 w-20 sm:w-28 min-h-[44px] rounded-xl border border-slate-300 bg-white px-2.5 sm:px-3 py-2 text-right font-mono text-base font-semibold tabular-nums focus:border-emerald-700 focus:outline-none"
                                  />
                                  <span className="w-9 sm:w-11 text-xs font-medium text-slate-500 truncate">
                                    {hist.unit}
                                  </span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Collapsible "Mặt hàng không đặt" section for the selected supplier & delivery date */}
                    {excludedActiveProducts.length > 0 && (
                      <div className="bg-slate-50/70">
                        <button
                          type="button"
                          onClick={() => setIsExcludedOpen((prev) => !prev)}
                          aria-expanded={isExcludedOpen}
                          className="flex w-full min-h-[48px] items-center justify-between gap-3 px-4 sm:px-5 py-3 text-left hover:bg-slate-100/70 transition-colors"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <EyeOff className="h-4 w-4 text-slate-500 shrink-0" />
                            <span className="text-xs sm:text-sm font-semibold text-slate-700">
                              Mặt hàng không đặt ({excludedActiveProducts.length})
                            </span>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 shrink-0">
                            <span>{isExcludedOpen ? 'Thu gọn' : 'Mở rộng'}</span>
                            {isExcludedOpen ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </span>
                        </button>

                        {isExcludedOpen && (
                          <div className="divide-y divide-slate-200/70 border-t border-slate-200 bg-white/70">
                            {excludedActiveProducts.map((product) => {
                              const prodImage = imageByProductId.get(product.id);
                              return (
                                <div
                                  key={product.id}
                                  className="flex items-center justify-between gap-3 px-4 sm:px-5 py-2.5 min-h-[56px]"
                                >
                                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                                    {prodImage && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setPreviewTarget({
                                            productName: product.name,
                                            unit: product.unit,
                                            image: prodImage,
                                          })
                                        }
                                        className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 opacity-75 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                                        aria-label={`Xem ảnh ${product.name}`}
                                      >
                                        <img
                                          src={prodImage.dataUrl}
                                          alt={product.name}
                                          className="h-full w-full object-cover"
                                        />
                                      </button>
                                    )}
                                    <div className="min-w-0 flex-1">
                                      <div className="text-sm font-medium text-slate-600 leading-snug">
                                        {product.name}
                                      </div>
                                      <div className="text-xs text-slate-400 mt-0.5">
                                        Đơn vị: {product.unit}
                                      </div>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={() => handleRestoreProductForDate(product.id)}
                                    className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-emerald-50 hover:border-emerald-600 hover:text-emerald-800 active:scale-[0.98] transition-colors"
                                  >
                                    <Eye className="h-4 w-4 text-emerald-700" />
                                    <span>Khôi phục</span>
                                  </button>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Feedback + Inline Confirm Footer (Keyboard-safe on iPhone) */}
                {(activeProducts.length > 0 || historicalExtraItems.length > 0) && (
                  <div className="border-t border-slate-200 bg-slate-50/70 p-4 sm:p-5 space-y-3">
                    {feedbackBanner && (
                      <div
                        role="status"
                        className={`rounded-xl border px-4 py-3 text-sm ${
                          feedbackBanner.type === 'success'
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                            : 'border-rose-200 bg-rose-50 text-rose-900'
                        }`}
                      >
                        <p className="font-medium">{feedbackBanner.message}</p>
                        {feedbackBanner.type === 'success' && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            <button
                              type="button"
                              onClick={handlePickNextDate}
                              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-white border border-emerald-300 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100/50"
                            >
                              <span>Chọn ngày tiếp theo</span>
                              <ChevronRight className="h-4 w-4" />
                            </button>
                            {currentOrder && getVisibleOrderItems(currentOrder).length > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  onOpenExportModal(selectedSupplier, [currentOrder])
                                }
                                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800"
                              >
                                <FileText className="h-4 w-4" />
                                <span>Xem & xuất tin nhắn</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                      <div className="text-xs text-slate-600 tabular-nums">
                        {selectedItemsCount > 0 ? (
                          <span>
                            Đang chọn <strong className="text-slate-900">{selectedItemsCount}</strong> sản phẩm cho ngày{' '}
                            <strong className="text-slate-900">{formatShortVNDate(selectedDate)}</strong>
                          </span>
                        ) : (
                          <span>Nhập số lượng vào sản phẩm muốn đặt, ô khác giữ trống.</span>
                        )}
                      </div>

                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleConfirm()}
                        className="min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-emerald-800 active:scale-[0.98] disabled:opacity-60 whitespace-nowrap"
                      >
                        <Check className="h-4 w-4" />
                        <span>
                          {currentOrder && currentOrder.status !== 'draft'
                            ? `Xác nhận cập nhật ${formatCompactVNDate(selectedDate)}`
                            : `Xác nhận ngày ${formatCompactVNDate(selectedDate)}`}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </section>

      <ImagePreviewModal
        open={previewTarget !== null}
        productName={previewTarget?.productName ?? ''}
        unit={previewTarget?.unit}
        image={previewTarget?.image ?? null}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
};
