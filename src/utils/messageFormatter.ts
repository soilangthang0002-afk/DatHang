import type {MessageTemplate, Order, OrderItemSnapshot, OrderLanguage, Supplier} from '../types/models';
import {formatDeliveryDateForLanguage} from './dateUtils';

export function getDefaultMessageTemplate(language: OrderLanguage): MessageTemplate {
  if (language === 'cs') {
    return {
      templateBody: [
        'Dobrý den,',
        '',
        'prosím o objednávku na {NGÀY_GIAO}:',
        '',
        '{DANH_SÁCH_SẢN_PHẨM}',
        '',
        'Děkuji.',
      ].join('\n'),
      itemFormat: '- {TÊN_SẢN_PHẨM}: {SỐ_LƯỢNG} {ĐƠN_VỊ}',
      groupByCategory: false,
      dateStyle: 'full',
    };
  }

  return {
    templateBody: [
      'Chào anh/chị,',
      '',
      'Em muốn đặt hàng giao ngày {NGÀY_GIAO}:',
      '',
      '{DANH_SÁCH_SẢN_PHẨM}',
      '',
      'Cảm ơn anh/chị!',
    ].join('\n'),
    itemFormat: '- {TÊN_SẢN_PHẨM}: {SỐ_LƯỢNG} {ĐƠN_VỊ}',
    groupByCategory: false,
    dateStyle: 'full',
  };
}

export function formatQuantityNumber(qty: number): string {
  if (Number.isInteger(qty)) return String(qty);
  return String(Number(qty.toFixed(3)));
}

export function formatOrderItemsList(
  items: OrderItemSnapshot[],
  template: MessageTemplate,
): string {
  const formatLine = (item: OrderItemSnapshot) => {
    const qtyStr = formatQuantityNumber(item.quantity);
    return template.itemFormat
      .replaceAll('{TÊN_SẢN_PHẨM}', item.productName)
      .replaceAll('{SỐ_LƯỢNG}', qtyStr)
      .replaceAll('{ĐƠN_VỊ}', item.unit);
  };

  if (!template.groupByCategory) {
    return items.map(formatLine).join('\n');
  }

  const groups = new Map<string, OrderItemSnapshot[]>();
  for (const item of items) {
    const key = item.categoryName || '';
    const existing = groups.get(key) ?? [];
    existing.push(item);
    groups.set(key, existing);
  }

  const blocks: string[] = [];
  for (const [catName, catItems] of groups.entries()) {
    const lines = catItems.map(formatLine).join('\n');
    if (catName) {
      blocks.push(`${catName}:\n${lines}`);
    } else {
      blocks.push(lines);
    }
  }
  return blocks.join('\n\n');
}

export function getVisibleOrderItems(order: Order): OrderItemSnapshot[] {
  const excluded = order.excludedProductIds;
  if (!excluded || excluded.length === 0) {
    return order.items.filter((item) => item.quantity > 0);
  }
  const excludedSet = new Set(excluded);
  return order.items.filter(
    (item) => !excludedSet.has(item.productId) && item.quantity > 0,
  );
}

export function buildSingleOrderMessage(
  supplier: Supplier,
  order: Order,
): string {
  const visibleItems = getVisibleOrderItems(order);
  if (visibleItems.length === 0) return '';

  const template = supplier.messageTemplate;
  const formattedDate = formatDeliveryDateForLanguage(
    order.deliveryDate,
    supplier.language,
    template.dateStyle,
  );
  const formattedItems = formatOrderItemsList(visibleItems, template);

  return template.templateBody
    .replaceAll('{NGÀY_GIAO}', formattedDate)
    .replaceAll('{DANH_SÁCH_SẢN_PHẨM}', formattedItems)
    .replaceAll('{TÊN_ĐỐI_TÁC}', supplier.name)
    .trim();
}

function adaptMultiDayTemplateText(
  text: string,
  language: OrderLanguage,
  shortDatesSummary: string,
  supplierName: string,
): string {
  let result = text.replaceAll('{TÊN_ĐỐI_TÁC}', supplierName);

  if (language === 'cs') {
    result = result
      .replace(/na\s+\{NGÀY_GIAO\}/gi, 'na tyto dny')
      .replace(/pro\s+\{NGÀY_GIAO\}/gi, 'pro tyto dny');
  } else {
    result = result
      .replace(/giao\s+ngày\s+\{NGÀY_GIAO\}/gi, 'cho các ngày giao sau')
      .replace(/đặt\s+hàng\s+ngày\s+\{NGÀY_GIAO\}/gi, 'đặt hàng cho các ngày sau')
      .replace(/ngày\s+\{NGÀY_GIAO\}/gi, 'các ngày sau');
  }

  return result.replaceAll('{NGÀY_GIAO}', shortDatesSummary).trim();
}

export function buildMultiOrderMessage(
  supplier: Supplier,
  orders: Order[],
): string {
  const nonEmptyOrders = orders.filter((o) => getVisibleOrderItems(o).length > 0);
  if (nonEmptyOrders.length === 0) return '';

  const sorted = [...nonEmptyOrders].sort((a, b) =>
    a.deliveryDate.localeCompare(b.deliveryDate),
  );
  if (sorted.length === 1) {
    return buildSingleOrderMessage(supplier, sorted[0]);
  }

  const template = supplier.messageTemplate;
  const body = template.templateBody;
  const itemsToken = '{DANH_SÁCH_SẢN_PHẨM}';

  const shortDatesSummary = sorted
    .map((o) => formatDeliveryDateForLanguage(o.deliveryDate, supplier.language, 'short'))
    .join(', ');

  const dateHeaderPrefix = supplier.language === 'cs' ? 'Dodání:' : 'Giao ngày:';

  // Keep each day's items strictly separated under its own chronological date header (never sum quantities across days)
  const dayBlocks = sorted.map((order) => {
    const formattedDate = formatDeliveryDateForLanguage(
      order.deliveryDate,
      supplier.language,
      template.dateStyle,
    );
    const formattedItems = formatOrderItemsList(getVisibleOrderItems(order), template);
    return `${dateHeaderPrefix} ${formattedDate}\n${formattedItems}`;
  });
  const combinedDaysText = dayBlocks.join('\n\n');

  const itemsIdx = body.indexOf(itemsToken);
  if (itemsIdx !== -1) {
    const rawBefore = body.slice(0, itemsIdx);
    const rawAfter = body.slice(itemsIdx + itemsToken.length);

    const opening = adaptMultiDayTemplateText(
      rawBefore,
      supplier.language,
      shortDatesSummary,
      supplier.name,
    );
    const closing = adaptMultiDayTemplateText(
      rawAfter,
      supplier.language,
      shortDatesSummary,
      supplier.name,
    );

    return [opening, combinedDaysText, closing].filter(Boolean).join('\n\n');
  }

  // Even if a custom template omitted {DANH_SÁCH_SẢN_PHẨM}, still emit ONE unified message
  const opening = adaptMultiDayTemplateText(
    body,
    supplier.language,
    shortDatesSummary,
    supplier.name,
  );
  return [opening, combinedDaysText].filter(Boolean).join('\n\n');
}

export function buildTemplatePreview(supplier: Supplier, template: MessageTemplate): string {
  const sampleItems: OrderItemSnapshot[] =
    supplier.language === 'cs'
      ? [
          {productId: 'p1', productName: 'Vepřový bůček', unit: 'kg', categoryName: 'Vepřové maso', quantity: 10},
          {productId: 'p2', productName: 'Vepřová plec', unit: 'kg', categoryName: 'Vepřové maso', quantity: 5},
        ]
      : [
          {productId: 'p1', productName: 'Thịt ba chỉ', unit: 'kg', categoryName: 'Thịt heo', quantity: 10},
          {productId: 'p2', productName: 'Thịt vai', unit: 'kg', categoryName: 'Thịt heo', quantity: 5},
        ];

  const previewSupplier: Supplier = {
    ...supplier,
    messageTemplate: template,
  };

  const sampleOrder: Order = {
    id: 'preview',
    supplierId: supplier.id,
    deliveryDate: '2026-12-15',
    status: 'confirmed',
    items: sampleItems,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  return buildSingleOrderMessage(previewSupplier, sampleOrder);
}
