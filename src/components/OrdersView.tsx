import {
  CheckSquare,
  FileText,
  Pencil,
  Send,
  Square,
  Trash2,
} from 'lucide-react';
import React, {useMemo, useState} from 'react';
import type {Order, OrderStatus, Supplier} from '../types/models';
import {formatVNWeekdayAndDate} from '../utils/dateUtils';
import {formatQuantityNumber, getVisibleOrderItems} from '../utils/messageFormatter';

interface OrdersViewProps {
  suppliers: Supplier[];
  orders: Order[];
  onEditOrder: (supplierId: string, deliveryDate: string) => void;
  onDeleteOrder: (order: Order) => void;
  onOpenExportModal: (supplier: Supplier, ordersToExport: Order[]) => void;
}

function getStatusText(status: OrderStatus): string {
  if (status === 'exported') return 'Đã xuất tin nhắn';
  if (status === 'confirmed') return 'Đã xác nhận';
  return 'Đang soạn';
}

export const OrdersView: React.FC<OrdersViewProps> = ({
  suppliers,
  orders,
  onEditOrder,
  onDeleteOrder,
  onOpenExportModal,
}) => {
  const [filterSupplierId, setFilterSupplierId] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | OrderStatus>('all');
  const [filterDate, setFilterDate] = useState<string>('');
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);

  const supplierMap = useMemo(() => {
    const map = new Map<string, Supplier>();
    for (const s of suppliers) map.set(s.id, s);
    return map;
  }, [suppliers]);

  const filteredOrders = useMemo(() => {
    return orders
      .filter((o) => {
        // Skip empty draft shells that only hold excludedProductIds with no ordered items
        if (o.status === 'draft' && getVisibleOrderItems(o).length === 0) return false;
        if (filterSupplierId !== 'all' && o.supplierId !== filterSupplierId) return false;
        if (filterStatus !== 'all' && o.status !== filterStatus) return false;
        if (filterDate && o.deliveryDate !== filterDate) return false;
        return true;
      })
      .sort((a, b) => b.deliveryDate.localeCompare(a.deliveryDate));
  }, [orders, filterSupplierId, filterStatus, filterDate]);

  const selectedOrders = useMemo(
    () =>
      orders.filter(
        (o) => selectedOrderIds.includes(o.id) && getVisibleOrderItems(o).length > 0,
      ),
    [orders, selectedOrderIds],
  );

  // Track which supplier is locked for multi-day selection
  const multiSelectSupplierId = selectedOrders[0]?.supplierId ?? null;

  const toggleSelectOrder = (order: Order) => {
    setSelectedOrderIds((prev) => {
      if (prev.includes(order.id)) {
        return prev.filter((id) => id !== order.id);
      }
      // If user picks an order of a different supplier, switch multi-select group to that supplier
      const currentSupplierId = orders.find((o) => o.id === prev[0])?.supplierId;
      if (currentSupplierId && currentSupplierId !== order.supplierId) {
        return [order.id];
      }
      return [...prev, order.id];
    });
  };

  const handleExportSelected = () => {
    if (selectedOrders.length === 0) return;
    const sup = supplierMap.get(selectedOrders[0].supplierId);
    if (!sup) return;
    onOpenExportModal(sup, selectedOrders);
  };

  return (
    <div className="space-y-5">
      {/* Filters Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Danh sách đơn hàng ({filteredOrders.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chọn 1 hoặc nhiều ngày của cùng một đối tác để gộp thành tin nhắn đặt hàng.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedOrders.length > 0 ? (
              <>
                <button
                  type="button"
                  onClick={() => setSelectedOrderIds([])}
                  className="min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                >
                  Bỏ chọn
                </button>
                <button
                  type="button"
                  onClick={handleExportSelected}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                >
                  <Send className="h-4 w-4" />
                  <span>
                    {selectedOrders.length > 1
                      ? `Gộp ${selectedOrders.length} ngày thành 1 tin`
                      : 'Xuất 1 ngày đã chọn'}
                  </span>
                </button>
              </>
            ) : (
              filterSupplierId !== 'all' &&
              filteredOrders.filter((o) => getVisibleOrderItems(o).length > 0).length >= 2 && (
                <button
                  type="button"
                  onClick={() => {
                    const sup = supplierMap.get(filterSupplierId);
                    const exportable = filteredOrders.filter(
                      (o) => getVisibleOrderItems(o).length > 0,
                    );
                    if (sup && exportable.length >= 2) {
                      onOpenExportModal(sup, exportable);
                    }
                  }}
                  className="min-h-[44px] inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 whitespace-nowrap"
                >
                  <Send className="h-4 w-4" />
                  <span>
                    Gộp {filteredOrders.filter((o) => getVisibleOrderItems(o).length > 0).length} ngày thành 1 tin
                  </span>
                </button>
              )
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <select
            value={filterSupplierId}
            onChange={(e) => {
              setFilterSupplierId(e.target.value);
              setSelectedOrderIds([]);
            }}
            aria-label="Lọc theo đối tác"
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-emerald-700 focus:outline-none"
          >
            <option value="all">Tất cả đối tác</option>
            {suppliers.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as 'all' | OrderStatus)}
            aria-label="Lọc theo trạng thái"
            className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-emerald-700 focus:outline-none"
          >
            <option value="all">Tất cả trạng thái</option>
            <option value="confirmed">Đã xác nhận</option>
            <option value="exported">Đã xuất tin nhắn</option>
            <option value="draft">Đang soạn</option>
          </select>

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              aria-label="Lọc theo ngày giao"
              className="flex-1 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 text-base text-slate-900 focus:border-emerald-700 focus:outline-none"
            />
            {filterDate && (
              <button
                type="button"
                onClick={() => setFilterDate('')}
                className="min-h-[44px] rounded-xl border border-slate-300 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Xóa ngày
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Orders List */}
      {filteredOrders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <FileText className="mx-auto h-7 w-7 text-slate-400" />
          <p className="mt-3 text-base font-semibold text-slate-900">
            Chưa có đơn hàng nào phù hợp
          </p>
          <p className="mt-1 text-sm text-slate-500">
            Hãy chuyển sang mục Đặt hàng để chọn đối tác và ngày giao hàng.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredOrders.map((order) => {
            const supplier = supplierMap.get(order.supplierId);
            const visibleItems = getVisibleOrderItems(order);
            const isChecked = selectedOrderIds.includes(order.id);
            const isSameGroupOrEmpty =
              !multiSelectSupplierId || multiSelectSupplierId === order.supplierId;

            return (
              <article
                key={order.id}
                className={`rounded-2xl border bg-white p-4 sm:p-5 flex flex-col justify-between gap-4 transition-colors ${
                  isChecked ? 'border-emerald-700 bg-emerald-50/30' : 'border-slate-200'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => toggleSelectOrder(order)}
                      className="flex items-start gap-3 text-left min-w-0 flex-1"
                    >
                      <span className="mt-0.5 text-emerald-700 shrink-0">
                        {isChecked ? (
                          <CheckSquare className="h-5 w-5" />
                        ) : (
                          <Square
                            className={`h-5 w-5 ${
                              isSameGroupOrEmpty ? 'text-slate-400' : 'text-slate-300'
                            }`}
                          />
                        )}
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-base font-bold text-slate-900 leading-snug">
                          {formatVNWeekdayAndDate(order.deliveryDate)}
                        </h3>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                          <span className="font-medium text-slate-700">
                            {supplier?.name ?? 'Đối tác đã xóa'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`font-semibold ${
                              order.status === 'draft' ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          >
                            {getStatusText(order.status)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">{visibleItems.length} món</span>
                        </div>
                      </div>
                    </button>
                  </div>

                  {/* Snapshot items */}
                  <ul className="border-t border-slate-100 pt-2.5 space-y-1.5 text-sm text-slate-700">
                    {visibleItems.map((item) => (
                      <li
                        key={item.productId}
                        className="flex items-baseline justify-between gap-3"
                      >
                        <span className="truncate">{item.productName}</span>
                        <span className="font-mono text-xs font-semibold text-slate-900 tabular-nums shrink-0">
                          {formatQuantityNumber(item.quantity)} {item.unit}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => onDeleteOrder(order)}
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-700"
                    aria-label="Xóa đơn hàng"
                    title="Xóa đơn hàng"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onEditOrder(order.supplierId, order.deliveryDate)}
                    className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Sửa đơn</span>
                  </button>

                  {supplier && visibleItems.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onOpenExportModal(supplier, [order])}
                      className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Send className="h-3.5 w-3.5" />
                      <span>Xuất tin</span>
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
