import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';
import React, {useEffect, useMemo, useRef, useState} from 'react';
import type {
  Category,
  MessageTemplate,
  Order,
  OrderLanguage,
  Product,
  ProductImage,
  Supplier,
} from '../types/models';
import {type ProcessedImageResult, processProductImageFile} from '../utils/imageUtils';
import {buildTemplatePreview, getDefaultMessageTemplate} from '../utils/messageFormatter';
import {ImagePreviewModal} from './ImagePreviewModal';
import {ViewportModal} from './ViewportModal';

interface SuppliersViewProps {
  suppliers: Supplier[];
  categories: Category[];
  products: Product[];
  productImages: ProductImage[];
  orders: Order[];
  activeSupplierId: string | null;
  onSelectSupplier: (id: string) => void;
  onCreateSupplier: (input: {
    name: string;
    language: OrderLanguage;
    contactInfo: string;
    notes: string;
  }) => Promise<Supplier>;
  onUpdateSupplier: (supplier: Supplier) => Promise<void>;
  onDeleteSupplier: (supplier: Supplier) => void;
  onDuplicateSupplier: (supplier: Supplier) => Promise<void>;
  onAddCategory: (supplierId: string, name: string) => Promise<void>;
  onUpdateCategory: (category: Category) => Promise<void>;
  onReorderCategories: (categories: Category[]) => Promise<void>;
  onDeleteCategory: (category: Category) => void;
  onAddProduct: (input: {
    supplierId: string;
    categoryId: string | null;
    name: string;
    unit: string;
    initialImage?: ProcessedImageResult | null;
  }) => Promise<void>;
  onUpdateProduct: (product: Product) => Promise<void>;
  onDeleteProduct: (product: Product, usedInOrdersCount: number) => void;
  onSaveProductImage: (productId: string, processed: ProcessedImageResult) => Promise<void>;
  onDeleteProductImage: (productId: string) => Promise<void>;
}

type SupplierSubTab = 'products' | 'categories' | 'template' | 'info';

export const SuppliersView: React.FC<SuppliersViewProps> = ({
  suppliers,
  categories,
  products,
  productImages,
  orders,
  activeSupplierId,
  onSelectSupplier,
  onCreateSupplier,
  onUpdateSupplier,
  onDeleteSupplier,
  onDuplicateSupplier,
  onAddCategory,
  onUpdateCategory,
  onReorderCategories,
  onDeleteCategory,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onSaveProductImage,
  onDeleteProductImage,
}) => {
  const [subTab, setSubTab] = useState<SupplierSubTab>('products');
  const [showNewSupplierModal, setShowNewSupplierModal] = useState(false);

  // New supplier form
  const [newSupName, setNewSupName] = useState('');
  const [newSupLang, setNewSupLang] = useState<OrderLanguage>('vi');
  const [newSupContact, setNewSupContact] = useState('');
  const [newSupNotes, setNewSupNotes] = useState('');

  const selectedSupplier = useMemo(
    () => suppliers.find((s) => s.id === activeSupplierId) ?? suppliers[0] ?? null,
    [suppliers, activeSupplierId],
  );

  const supCategories = useMemo(
    () =>
      selectedSupplier
        ? categories
            .filter((c) => c.supplierId === selectedSupplier.id)
            .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt)
        : [],
    [categories, selectedSupplier],
  );

  const supProducts = useMemo(
    () =>
      selectedSupplier
        ? products
            .filter((p) => p.supplierId === selectedSupplier.id)
            .sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt - b.createdAt)
        : [],
    [products, selectedSupplier],
  );

  const productUsageCount = useMemo(() => {
    const counts = new Map<string, number>();
    for (const order of orders) {
      for (const item of order.items) {
        counts.set(item.productId, (counts.get(item.productId) ?? 0) + 1);
      }
    }
    return counts;
  }, [orders]);

  // Product management states
  const [prodFilter, setProdFilter] = useState<'active' | 'hidden' | 'all'>('active');
  const [newProdName, setNewProdName] = useState('');
  const [newProdUnit, setNewProdUnit] = useState('kg');
  const [newProdCatId, setNewProdCatId] = useState<string>('');
  const [newProdImage, setNewProdImage] = useState<ProcessedImageResult | null>(null);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Product image picking & preview states
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const imageTargetRef = useRef<'new' | string | null>(null);
  const [imageBusyProductId, setImageBusyProductId] = useState<string | null>(null);
  const [imageFeedback, setImageFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [previewTarget, setPreviewTarget] = useState<{
    productName: string;
    unit: string;
    image: ProductImage;
  } | null>(null);

  const imageByProductId = useMemo(() => {
    const map = new Map<string, ProductImage>();
    for (const img of productImages) {
      map.set(img.productId, img);
    }
    return map;
  }, [productImages]);

  // Category management states
  const [newCatName, setNewCatName] = useState('');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');

  // Template management state
  const [draftTemplate, setDraftTemplate] = useState<MessageTemplate>(() =>
    getDefaultMessageTemplate('vi'),
  );
  const [templateSavedMsg, setTemplateSavedMsg] = useState<string | null>(null);

  // Info management state
  const [editSupName, setEditSupName] = useState('');
  const [editSupLang, setEditSupLang] = useState<OrderLanguage>('vi');
  const [editSupContact, setEditSupContact] = useState('');
  const [editSupNotes, setEditSupNotes] = useState('');
  const [infoSavedMsg, setInfoSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!selectedSupplier) return;
    setDraftTemplate({...selectedSupplier.messageTemplate});
    setEditSupName(selectedSupplier.name);
    setEditSupLang(selectedSupplier.language);
    setEditSupContact(selectedSupplier.contactInfo);
    setEditSupNotes(selectedSupplier.notes);
    setTemplateSavedMsg(null);
    setInfoSavedMsg(null);
    setEditingProduct(null);
    setEditingCatId(null);
    setNewProdImage(null);
    setImageFeedback(null);
  }, [selectedSupplier?.id]);

  const handleTriggerImagePicker = (target: 'new' | string) => {
    imageTargetRef.current = target;
    setImageFeedback(null);
    if (imageInputRef.current) {
      imageInputRef.current.value = '';
      imageInputRef.current.click();
    }
  };

  const handleImageFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const target = imageTargetRef.current;
    // Always reset input so picking the same image again still triggers onChange
    if (imageInputRef.current) {
      imageInputRef.current.value = '';
    }
    if (!file || !target) {
      // User cancelled picker — keep existing state unchanged
      return;
    }

    setImageBusyProductId(target);
    setImageFeedback(null);
    try {
      const processed = await processProductImageFile(file);
      if (target === 'new') {
        setNewProdImage(processed);
      } else {
        await onSaveProductImage(target, processed);
        setImageFeedback({
          type: 'success',
          message: 'Đã lưu ảnh sản phẩm độc lập trên thiết bị.',
        });
      }
    } catch (err) {
      setImageFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Không thể xử lý hoặc lưu ảnh sản phẩm.',
      });
    } finally {
      setImageBusyProductId(null);
      imageTargetRef.current = null;
    }
  };

  const handleRemoveProductImage = async (productId: string) => {
    setImageBusyProductId(productId);
    setImageFeedback(null);
    try {
      await onDeleteProductImage(productId);
      setImageFeedback({
        type: 'success',
        message: 'Đã xóa ảnh đại diện của sản phẩm.',
      });
    } catch (err) {
      setImageFeedback({
        type: 'error',
        message:
          err instanceof Error ? err.message : 'Không thể xóa ảnh sản phẩm.',
      });
    } finally {
      setImageBusyProductId(null);
    }
  };

  const handleCreateSupplierSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSupName.trim()) return;
    const created = await onCreateSupplier({
      name: newSupName.trim(),
      language: newSupLang,
      contactInfo: newSupContact.trim(),
      notes: newSupNotes.trim(),
    });
    setNewSupName('');
    setNewSupLang('vi');
    setNewSupContact('');
    setNewSupNotes('');
    setShowNewSupplierModal(false);
    onSelectSupplier(created.id);
    setSubTab('products');
  };

  const handleAddProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplier || !newProdName.trim() || !newProdUnit.trim()) return;
    setImageFeedback(null);
    try {
      await onAddProduct({
        supplierId: selectedSupplier.id,
        categoryId: newProdCatId || null,
        name: newProdName.trim(),
        unit: newProdUnit.trim(),
        initialImage: newProdImage,
      });
      setNewProdName('');
      setNewProdImage(null);
    } catch (err) {
      setImageFeedback({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Không thể lưu sản phẩm hoặc ảnh vào bộ nhớ thiết bị.',
      });
    }
  };

  const handleSaveProductEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !editingProduct.name.trim() || !editingProduct.unit.trim()) return;
    await onUpdateProduct({
      ...editingProduct,
      name: editingProduct.name.trim(),
      unit: editingProduct.unit.trim(),
    });
    setEditingProduct(null);
  };

  const handleAddCategorySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplier || !newCatName.trim()) return;
    await onAddCategory(selectedSupplier.id, newCatName.trim());
    setNewCatName('');
  };

  const handleMoveCategory = async (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= supCategories.length) return;
    const reordered = [...supCategories];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(targetIdx, 0, moved);
    const updated = reordered.map((c, idx) => ({...c, sortOrder: idx}));
    await onReorderCategories(updated);
  };

  const handleSaveTemplate = async () => {
    if (!selectedSupplier) return;
    await onUpdateSupplier({
      ...selectedSupplier,
      messageTemplate: draftTemplate,
      updatedAt: Date.now(),
    });
    setTemplateSavedMsg('Đã lưu mẫu tin nhắn riêng cho đối tác này.');
  };

  const handleSaveInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSupplier || !editSupName.trim()) return;
    await onUpdateSupplier({
      ...selectedSupplier,
      name: editSupName.trim(),
      language: editSupLang,
      contactInfo: editSupContact.trim(),
      notes: editSupNotes.trim(),
      updatedAt: Date.now(),
    });
    setInfoSavedMsg('Đã cập nhật thông tin đối tác.');
  };

  const filteredProducts = useMemo(() => {
    if (prodFilter === 'active') return supProducts.filter((p) => p.isActive);
    if (prodFilter === 'hidden') return supProducts.filter((p) => !p.isActive);
    return supProducts;
  }, [supProducts, prodFilter]);

  const catNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of supCategories) m.set(c.id, c.name);
    return m;
  }, [supCategories]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Supplier List Panel */}
      <aside className="lg:col-span-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-slate-700">
            Danh sách đối tác ({suppliers.length})
          </h2>
          <button
            type="button"
            onClick={() => setShowNewSupplierModal(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Thêm đối tác</span>
          </button>
        </div>

        {suppliers.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
            Chưa có đối tác nào. Bấm “Thêm đối tác” để bắt đầu.
          </div>
        ) : (
          <div className="flex lg:flex-col gap-2 overflow-x-auto pb-1 lg:pb-0 no-scrollbar">
            {suppliers.map((sup) => {
              const isSelected = selectedSupplier?.id === sup.id;
              const activeCount = products.filter(
                (p) => p.supplierId === sup.id && p.isActive,
              ).length;
              return (
                <button
                  key={sup.id}
                  type="button"
                  onClick={() => onSelectSupplier(sup.id)}
                  className={`min-h-[48px] shrink-0 lg:w-full text-left rounded-2xl border px-4 py-3 transition-colors ${
                    isSelected
                      ? 'border-emerald-700 bg-emerald-50/70 text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="font-semibold text-sm truncate">{sup.name}</div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-slate-500 whitespace-nowrap">
                    <span>{sup.language === 'cs' ? 'Tiếng Séc' : 'Tiếng Việt'}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{activeCount} sản phẩm</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </aside>

      {/* Selected Supplier Workspace */}
      <section className="lg:col-span-8">
        {!selectedSupplier ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            Chọn hoặc thêm một đối tác để quản lý sản phẩm, nhóm hàng và mẫu tin nhắn.
          </div>
        ) : (
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            {/* Supplier Header & Sub-tabs */}
            <div className="border-b border-slate-200 px-4 sm:px-5 pt-4 pb-3 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">{selectedSupplier.name}</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Ngôn ngữ đặt hàng:{' '}
                    <strong className="text-slate-700">
                      {selectedSupplier.language === 'cs' ? 'Tiếng Séc' : 'Tiếng Việt'}
                    </strong>
                    {selectedSupplier.contactInfo ? ` · ${selectedSupplier.contactInfo}` : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onDuplicateSupplier(selectedSupplier)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Sao chép cấu hình</span>
                </button>
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl overflow-x-auto no-scrollbar">
                {(
                  [
                    {id: 'products', label: 'Sản phẩm'},
                    {id: 'categories', label: 'Nhóm hàng'},
                    {id: 'template', label: 'Mẫu tin nhắn'},
                    {id: 'info', label: 'Thông tin'},
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSubTab(tab.id)}
                    className={`min-h-[40px] flex-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      subTab === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Sub-tab 1: Products */}
            {subTab === 'products' && (
              <div className="p-4 sm:p-5 space-y-5">
                {/* Hidden native file input prioritizing iPhone Photo Library (no capture attribute) */}
                <input
                  ref={imageInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleImageFileSelected(e)}
                  className="hidden"
                />

                <form
                  onSubmit={(e) => void handleAddProductSubmit(e)}
                  className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-3"
                >
                  <h3 className="text-xs font-semibold text-slate-700">Thêm sản phẩm mới</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <input
                      type="text"
                      required
                      value={newProdName}
                      onChange={(e) => setNewProdName(e.target.value)}
                      placeholder="Tên sản phẩm (vd: Thịt ba chỉ)"
                      className="sm:col-span-5 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={newProdUnit}
                      onChange={(e) => setNewProdUnit(e.target.value)}
                      placeholder="Đơn vị (kg, khay...)"
                      className="sm:col-span-3 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
                    />
                    <select
                      value={newProdCatId}
                      onChange={(e) => setNewProdCatId(e.target.value)}
                      aria-label="Chọn nhóm hàng"
                      className="sm:col-span-4 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-emerald-700 focus:outline-none"
                    >
                      <option value="">Không chọn nhóm</option>
                      {supCategories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2.5">
                    <div className="flex items-center gap-2">
                      {newProdImage ? (
                        <div className="flex items-center gap-2">
                          <img
                            src={newProdImage.dataUrl}
                            alt="Ảnh xem trước"
                            className="h-11 w-11 rounded-xl border border-slate-200 object-cover bg-white"
                          />
                          <button
                            type="button"
                            disabled={imageBusyProductId === 'new'}
                            onClick={() => handleTriggerImagePicker('new')}
                            className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            Đổi ảnh
                          </button>
                          <button
                            type="button"
                            onClick={() => setNewProdImage(null)}
                            className="min-h-[40px] rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            Bỏ ảnh
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={imageBusyProductId === 'new'}
                          onClick={() => handleTriggerImagePicker('new')}
                          className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                        >
                          <ImagePlus className="h-4 w-4 text-emerald-700" />
                          <span>
                            {imageBusyProductId === 'new'
                              ? 'Đang xử lý ảnh...'
                              : 'Chọn ảnh từ thư viện'}
                          </span>
                        </button>
                      )}
                    </div>

                    <button
                      type="submit"
                      disabled={imageBusyProductId === 'new'}
                      className="min-h-[44px] inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
                    >
                      <Plus className="h-4 w-4" />
                      <span>Thêm sản phẩm</span>
                    </button>
                  </div>
                </form>

                {imageFeedback && (
                  <div
                    role="status"
                    className={`flex items-start gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-semibold ${
                      imageFeedback.type === 'success'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                        : 'border-rose-200 bg-rose-50 text-rose-900'
                    }`}
                  >
                    {imageFeedback.type === 'success' ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700 mt-0.5" />
                    ) : (
                      <AlertCircle className="h-4 w-4 shrink-0 text-rose-700 mt-0.5" />
                    )}
                    <span className="flex-1">{imageFeedback.message}</span>
                    <button
                      type="button"
                      onClick={() => setImageFeedback(null)}
                      className="text-slate-500 hover:text-slate-800"
                      aria-label="Đóng thông báo"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                )}

                {/* Filter bar */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                    {(
                      [
                        {id: 'active', label: `Đang dùng (${supProducts.filter((p) => p.isActive).length})`},
                        {id: 'hidden', label: `Đã ẩn (${supProducts.filter((p) => !p.isActive).length})`},
                        {id: 'all', label: `Tất cả (${supProducts.length})`},
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setProdFilter(f.id)}
                        className={`min-h-[36px] px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                          prodFilter === f.id
                            ? 'bg-white text-slate-900 shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-slate-500">
                    Đổi tên, ảnh hoặc ẩn sản phẩm không làm thay đổi đơn cũ.
                  </p>
                </div>

                {/* Product list */}
                {filteredProducts.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    Không có sản phẩm nào trong mục này.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {filteredProducts.map((prod) => {
                      const usedCount = productUsageCount.get(prod.id) ?? 0;
                      const isEditing = editingProduct?.id === prod.id;
                      const prodImage = imageByProductId.get(prod.id);
                      const isImageBusy = imageBusyProductId === prod.id;

                      if (isEditing && editingProduct) {
                        return (
                          <form
                            key={prod.id}
                            onSubmit={(e) => void handleSaveProductEdit(e)}
                            className="p-3.5 bg-emerald-50/40 space-y-3"
                          >
                            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                              <input
                                type="text"
                                required
                                value={editingProduct.name}
                                onChange={(e) =>
                                  setEditingProduct({...editingProduct, name: e.target.value})
                                }
                                className="sm:col-span-5 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base"
                              />
                              <input
                                type="text"
                                required
                                value={editingProduct.unit}
                                onChange={(e) =>
                                  setEditingProduct({...editingProduct, unit: e.target.value})
                                }
                                className="sm:col-span-3 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base"
                              />
                              <select
                                value={editingProduct.categoryId ?? ''}
                                onChange={(e) =>
                                  setEditingProduct({
                                    ...editingProduct,
                                    categoryId: e.target.value || null,
                                  })
                                }
                                className="sm:col-span-4 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base"
                              >
                                <option value="">Không chọn nhóm</option>
                                {supCategories.map((c) => (
                                  <option key={c.id} value={c.id}>
                                    {c.name}
                                  </option>
                                ))}
                              </select>
                            </div>

                            {/* Edit product image controls */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                              <div className="flex flex-wrap items-center gap-2">
                                {prodImage && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewTarget({
                                        productName: editingProduct.name,
                                        unit: editingProduct.unit,
                                        image: prodImage,
                                      })
                                    }
                                    className="h-11 w-11 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white"
                                    aria-label={`Xem ảnh ${editingProduct.name}`}
                                  >
                                    <img
                                      src={prodImage.dataUrl}
                                      alt={editingProduct.name}
                                      className="h-full w-full object-cover"
                                    />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={isImageBusy}
                                  onClick={() => handleTriggerImagePicker(prod.id)}
                                  className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                                >
                                  <ImagePlus className="h-3.5 w-3.5 text-emerald-700" />
                                  <span>
                                    {isImageBusy
                                      ? 'Đang lưu ảnh...'
                                      : prodImage
                                        ? 'Thay ảnh'
                                        : 'Thêm ảnh'}
                                  </span>
                                </button>
                                {prodImage && (
                                  <button
                                    type="button"
                                    disabled={isImageBusy}
                                    onClick={() => void handleRemoveProductImage(prod.id)}
                                    className="min-h-[40px] rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                                  >
                                    Xóa ảnh
                                  </button>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => setEditingProduct(null)}
                                  className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700"
                                >
                                  Hủy
                                </button>
                                <button
                                  type="submit"
                                  className="min-h-[40px] rounded-xl bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white"
                                >
                                  Lưu sửa
                                </button>
                              </div>
                            </div>
                          </form>
                        );
                      }

                      return (
                        <div
                          key={prod.id}
                          className={`px-4 py-3 space-y-2 ${
                            prod.isActive ? 'bg-white' : 'bg-slate-50/80 opacity-80'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-3 min-w-0 flex-1">
                              {prodImage && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewTarget({
                                      productName: prod.name,
                                      unit: prod.unit,
                                      image: prodImage,
                                    })
                                  }
                                  className="h-12 w-12 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-50 focus:outline-none focus:ring-2 focus:ring-emerald-600 active:scale-95 transition-transform"
                                  aria-label={`Xem ảnh ${prod.name}`}
                                  title="Chạm để xem ảnh lớn hơn"
                                >
                                  <img
                                    src={prodImage.dataUrl}
                                    alt={prod.name}
                                    className="h-full w-full object-cover"
                                  />
                                </button>
                              )}

                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-semibold text-slate-900 truncate">
                                  {prod.name}
                                </div>
                                <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                                  <span>{prod.unit}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {prod.categoryId && catNameMap.has(prod.categoryId)
                                      ? catNameMap.get(prod.categoryId)
                                      : 'Chưa phân nhóm'}
                                  </span>
                                  {!prod.isActive && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="text-amber-700 font-medium">Đang ẩn</span>
                                    </>
                                  )}
                                  {usedCount > 0 && (
                                    <>
                                      <span aria-hidden="true">·</span>
                                      <span className="tabular-nums">Đã đặt {usedCount} đơn</span>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => setEditingProduct({...prod})}
                                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                aria-label={`Sửa ${prod.name}`}
                                title="Sửa sản phẩm"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void onUpdateProduct({...prod, isActive: !prod.isActive})
                                }
                                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                                aria-label={prod.isActive ? `Ẩn ${prod.name}` : `Hiện ${prod.name}`}
                                title={prod.isActive ? 'Ẩn sản phẩm' : 'Hiện lại sản phẩm'}
                              >
                                {prod.isActive ? (
                                  <EyeOff className="h-4 w-4" />
                                ) : (
                                  <Eye className="h-4 w-4 text-emerald-700" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeleteProduct(prod, usedCount)}
                                className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                                aria-label={`Xóa ${prod.name}`}
                                title="Xóa sản phẩm"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </div>
                          </div>

                          {/* Quick image actions (Add / Replace / Delete) directly in product management */}
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={isImageBusy}
                              onClick={() => handleTriggerImagePicker(prod.id)}
                              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                            >
                              <ImagePlus className="h-3.5 w-3.5 text-emerald-700" />
                              <span>
                                {isImageBusy
                                  ? 'Đang xử lý ảnh...'
                                  : prodImage
                                    ? 'Thay ảnh'
                                    : 'Thêm ảnh'}
                              </span>
                            </button>
                            {prodImage && (
                              <button
                                type="button"
                                disabled={isImageBusy}
                                onClick={() => void handleRemoveProductImage(prod.id)}
                                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50 disabled:opacity-60"
                              >
                                <span>Xóa ảnh</span>
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Sub-tab 2: Categories */}
            {subTab === 'categories' && (
              <div className="p-4 sm:p-5 space-y-5">
                <form
                  onSubmit={(e) => void handleAddCategorySubmit(e)}
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    type="text"
                    required
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                    placeholder="Tên nhóm hàng mới (vd: Thịt heo, Rau củ...)"
                    className="flex-1 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-700 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Thêm nhóm</span>
                  </button>
                </form>

                {supCategories.length === 0 ? (
                  <p className="py-6 text-center text-sm text-slate-500">
                    Chưa có nhóm hàng nào. Thêm nhóm hàng để phân loại danh sách sản phẩm khi đặt.
                  </p>
                ) : (
                  <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                    {supCategories.map((cat, idx) => {
                      const count = supProducts.filter((p) => p.categoryId === cat.id).length;
                      const isEditing = editingCatId === cat.id;

                      return (
                        <div
                          key={cat.id}
                          className="flex items-center justify-between gap-2 px-4 py-3 bg-white"
                        >
                          {isEditing ? (
                            <div className="flex-1 flex items-center gap-2">
                              <input
                                type="text"
                                value={editingCatName}
                                onChange={(e) => setEditingCatName(e.target.value)}
                                className="flex-1 min-h-[44px] rounded-xl border border-emerald-600 px-3 text-base"
                              />
                              <button
                                type="button"
                                onClick={async () => {
                                  if (editingCatName.trim()) {
                                    await onUpdateCategory({
                                      ...cat,
                                      name: editingCatName.trim(),
                                    });
                                  }
                                  setEditingCatId(null);
                                }}
                                className="min-h-[44px] rounded-xl bg-emerald-700 px-3.5 text-xs font-semibold text-white"
                              >
                                Lưu
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingCatId(null)}
                                className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-600"
                              >
                                Hủy
                              </button>
                            </div>
                          ) : (
                            <>
                              <div className="min-w-0 flex-1">
                                <div className="text-sm font-semibold text-slate-900 truncate">
                                  {cat.name}
                                </div>
                                <div className="text-xs text-slate-500 tabular-nums">
                                  {count} sản phẩm
                                </div>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => void handleMoveCategory(idx, -1)}
                                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                                  aria-label="Chuyển lên"
                                >
                                  <ArrowUp className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === supCategories.length - 1}
                                  onClick={() => void handleMoveCategory(idx, 1)}
                                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 disabled:opacity-30"
                                  aria-label="Chuyển xuống"
                                >
                                  <ArrowDown className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCatId(cat.id);
                                    setEditingCatName(cat.name);
                                  }}
                                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                                  aria-label={`Sửa nhóm ${cat.name}`}
                                >
                                  <Pencil className="h-4 w-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => onDeleteCategory(cat)}
                                  className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                                  aria-label={`Xóa nhóm ${cat.name}`}
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Sub-tab 3: Bilingual Message Template */}
            {subTab === 'template' && (
              <div className="p-4 sm:p-5 space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs text-slate-600">
                    Mẫu tin nhắn riêng của <strong>{selectedSupplier.name}</strong> (
                    {selectedSupplier.language === 'cs' ? 'Tiếng Séc' : 'Tiếng Việt'}). Không ảnh hưởng đối tác khác.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftTemplate(getDefaultMessageTemplate(selectedSupplier.language));
                      setTemplateSavedMsg(null);
                    }}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Khôi phục mặc định</span>
                  </button>
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                      <label
                        htmlFor="tpl-body"
                        className="text-xs font-semibold text-slate-700"
                      >
                        Nội dung mẫu tin nhắn
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {['{NGÀY_GIAO}', '{DANH_SÁCH_SẢN_PHẨM}', '{TÊN_ĐỐI_TÁC}'].map((token) => (
                          <button
                            key={token}
                            type="button"
                            onClick={() =>
                              setDraftTemplate((prev) => ({
                                ...prev,
                                templateBody: `${prev.templateBody}${
                                  prev.templateBody.endsWith('\n') || prev.templateBody === ''
                                    ? ''
                                    : '\n'
                                }${token}`,
                              }))
                            }
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                          >
                            + {token}
                          </button>
                        ))}
                      </div>
                    </div>
                    <textarea
                      id="tpl-body"
                      rows={7}
                      value={draftTemplate.templateBody}
                      onChange={(e) => {
                        setDraftTemplate({...draftTemplate, templateBody: e.target.value});
                        setTemplateSavedMsg(null);
                      }}
                      className="w-full rounded-xl border border-slate-300 bg-white p-3 text-base text-slate-900 leading-relaxed focus:border-emerald-700 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="tpl-item-format"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Định dạng từng dòng sản phẩm
                      </label>
                      <input
                        id="tpl-item-format"
                        type="text"
                        value={draftTemplate.itemFormat}
                        onChange={(e) => {
                          setDraftTemplate({...draftTemplate, itemFormat: e.target.value});
                          setTemplateSavedMsg(null);
                        }}
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-emerald-700 focus:outline-none"
                      />
                      <p className="mt-1 text-[11px] text-slate-500">
                        Biến: {'{TÊN_SẢN_PHẨM}'}, {'{SỐ_LƯỢNG}'}, {'{ĐƠN_VỊ}'}
                      </p>
                    </div>

                    <div>
                      <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                        Hiển thị ngày giao
                      </span>
                      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                        <button
                          type="button"
                          onClick={() =>
                            setDraftTemplate({...draftTemplate, dateStyle: 'full'})
                          }
                          className={`flex-1 min-h-[38px] rounded-lg px-2.5 text-xs font-medium transition-colors ${
                            draftTemplate.dateStyle === 'full'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600'
                          }`}
                        >
                          Có thứ & ngày
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDraftTemplate({...draftTemplate, dateStyle: 'short'})
                          }
                          className={`flex-1 min-h-[38px] rounded-lg px-2.5 text-xs font-medium transition-colors ${
                            draftTemplate.dateStyle === 'short'
                              ? 'bg-white text-slate-900 shadow-xs'
                              : 'text-slate-600'
                          }`}
                        >
                          Chỉ ngày tháng
                        </button>
                      </div>
                    </div>
                  </div>

                  <label className="flex items-center gap-2.5 py-1 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftTemplate.groupByCategory}
                      onChange={(e) =>
                        setDraftTemplate({...draftTemplate, groupByCategory: e.target.checked})
                      }
                      className="h-5 w-5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-700"
                    />
                    <span className="text-sm text-slate-700">
                      Chia sản phẩm theo tên nhóm hàng trong tin nhắn
                    </span>
                  </label>
                </div>

                {/* Live Preview */}
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                  <div className="text-xs font-semibold text-slate-600">
                    Xem trước tin nhắn mẫu
                  </div>
                  <pre className="whitespace-pre-wrap font-sans text-sm text-slate-900 leading-relaxed">
                    {buildTemplatePreview(selectedSupplier, draftTemplate)}
                  </pre>
                </div>

                {templateSavedMsg && (
                  <p className="text-xs font-semibold text-emerald-700">{templateSavedMsg}</p>
                )}

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => void handleSaveTemplate()}
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                  >
                    <Check className="h-4 w-4" />
                    <span>Lưu mẫu tin nhắn</span>
                  </button>
                </div>
              </div>
            )}

            {/* Sub-tab 4: Supplier Info & Delete */}
            {subTab === 'info' && (
              <form onSubmit={(e) => void handleSaveInfo(e)} className="p-4 sm:p-5 space-y-4">
                <div>
                  <label htmlFor="edit-sup-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Tên đối tác
                  </label>
                  <input
                    id="edit-sup-name"
                    type="text"
                    required
                    value={editSupName}
                    onChange={(e) => {
                      setEditSupName(e.target.value);
                      setInfoSavedMsg(null);
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Ngôn ngữ đặt hàng
                  </span>
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl max-w-xs">
                    <button
                      type="button"
                      onClick={() => setEditSupLang('vi')}
                      className={`flex-1 min-h-[40px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                        editSupLang === 'vi'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Tiếng Việt
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditSupLang('cs')}
                      className={`flex-1 min-h-[40px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                        editSupLang === 'cs'
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600'
                      }`}
                    >
                      Tiếng Séc
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="edit-sup-contact" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Thông tin liên hệ (SĐT / Zalo / WhatsApp)
                  </label>
                  <input
                    id="edit-sup-contact"
                    type="text"
                    value={editSupContact}
                    onChange={(e) => {
                      setEditSupContact(e.target.value);
                      setInfoSavedMsg(null);
                    }}
                    className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 text-base text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="edit-sup-notes" className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Ghi chú
                  </label>
                  <textarea
                    id="edit-sup-notes"
                    rows={3}
                    value={editSupNotes}
                    onChange={(e) => {
                      setEditSupNotes(e.target.value);
                      setInfoSavedMsg(null);
                    }}
                    className="w-full rounded-xl border border-slate-300 bg-white p-3.5 text-base text-slate-900 focus:border-emerald-700 focus:outline-none"
                  />
                </div>

                {infoSavedMsg && (
                  <p className="text-xs font-semibold text-emerald-700">{infoSavedMsg}</p>
                )}

                <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onDeleteSupplier(selectedSupplier)}
                    className="min-h-[44px] inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>Xóa đối tác này</span>
                  </button>

                  <button
                    type="submit"
                    className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
                  >
                    <Check className="h-4 w-4" />
                    <span>Lưu thông tin</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </section>

      {/* Create New Supplier Modal (uses shared ViewportModal + ViewportManager) */}
      <ViewportModal open={showNewSupplierModal} labelledBy="new-supplier-title">
        <form
          onSubmit={(e) => void handleCreateSupplierSubmit(e)}
          className="flex flex-1 min-h-0 flex-col overflow-hidden"
        >
          {/* Fixed Modal Header */}
          <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
            <h3 id="new-supplier-title" className="text-lg font-bold text-slate-900">
              Thêm đối tác mới
            </h3>
            <button
              type="button"
              onClick={() => setShowNewSupplierModal(false)}
              className="inline-flex min-h-[44px] min-w-[44px] -mr-2 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              aria-label="Đóng"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Single Scrollable Body */}
          <div
            data-modal-scroll
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-5 py-4 space-y-4"
          >
            <div>
              <label htmlFor="new-sup-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Tên đối tác
              </label>
              <input
                id="new-sup-name"
                type="text"
                required
                value={newSupName}
                onChange={(e) => setNewSupName(e.target.value)}
                placeholder="Ví dụ: Thực Phẩm Minh Anh"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                Ngôn ngữ tin nhắn đặt hàng
              </span>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
                <button
                  type="button"
                  onClick={() => setNewSupLang('vi')}
                  className={`flex-1 min-h-[40px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                    newSupLang === 'vi'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Tiếng Việt
                </button>
                <button
                  type="button"
                  onClick={() => setNewSupLang('cs')}
                  className={`flex-1 min-h-[40px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                    newSupLang === 'cs'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  Tiếng Séc
                </button>
              </div>
            </div>

            <div>
              <label htmlFor="new-sup-contact" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Liên hệ (tùy chọn)
              </label>
              <input
                id="new-sup-contact"
                type="text"
                value={newSupContact}
                onChange={(e) => setNewSupContact(e.target.value)}
                placeholder="SĐT, Zalo hoặc WhatsApp"
                className="w-full min-h-[44px] rounded-xl border border-slate-300 px-3.5 text-base text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="new-sup-notes" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Ghi chú (tùy chọn)
              </label>
              <textarea
                id="new-sup-notes"
                rows={2}
                value={newSupNotes}
                onChange={(e) => setNewSupNotes(e.target.value)}
                placeholder="Giờ chốt đơn, ghi chú giao hàng..."
                className="w-full rounded-xl border border-slate-300 p-3 text-base text-slate-900 focus:border-emerald-700 focus:outline-none"
              />
            </div>
          </div>

          {/* Fixed Modal Footer */}
          <div className="flex shrink-0 justify-end gap-2.5 border-t border-slate-200 bg-white px-5 py-3.5">
            <button
              type="button"
              onClick={() => setShowNewSupplierModal(false)}
              className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Tạo đối tác
            </button>
          </div>
        </form>
      </ViewportModal>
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
