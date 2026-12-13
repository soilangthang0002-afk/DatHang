import type {DateFormatStyle, OrderLanguage} from '../types/models';

const VI_WEEKDAYS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

const VI_SHORT_WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

const CS_WEEKDAYS = [
  'neděle',
  'pondělí',
  'úterý',
  'středa',
  'čtvrtek',
  'pátek',
  'sobota',
];

export function toLocalDateISO(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseLocalDateISO(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysISO(isoDate: string, days: number): string {
  const date = parseLocalDateISO(isoDate);
  date.setDate(date.getDate() + days);
  return toLocalDateISO(date);
}

export function getTodayISO(): string {
  return toLocalDateISO(new Date());
}

export function getQuickDateOptions(count = 7): Array<{
  iso: string;
  labelTop: string;
  dayNum: string;
  monthLabel: string;
  relativeLabel: string | null;
}> {
  const today = new Date();
  const options = [];
  for (let i = 0; i < count; i++) {
    const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
    const iso = toLocalDateISO(d);
    const weekday = VI_SHORT_WEEKDAYS[d.getDay()];
    const dayNum = String(d.getDate()).padStart(2, '0');
    const monthLabel = String(d.getMonth() + 1).padStart(2, '0');
    let relativeLabel: string | null = null;
    if (i === 0) relativeLabel = 'Hôm nay';
    else if (i === 1) relativeLabel = 'Ngày mai';
    else if (i === 2) relativeLabel = 'Ngày kia';

    options.push({
      iso,
      labelTop: weekday,
      dayNum,
      monthLabel,
      relativeLabel,
    });
  }
  return options;
}

export function formatShortVNDate(isoDate: string): string {
  const [y, m, d] = isoDate.split('-');
  if (!y || !m || !d) return isoDate;
  return `${d}/${m}/${y}`;
}

export function formatCompactVNDate(isoDate: string): string {
  const [, m, d] = isoDate.split('-');
  if (!m || !d) return isoDate;
  return `${d}/${m}`;
}

export function formatVNWeekdayAndDate(isoDate: string): string {
  const date = parseLocalDateISO(isoDate);
  const weekday = VI_WEEKDAYS[date.getDay()];
  return `${weekday}, ${formatShortVNDate(isoDate)}`;
}

export function formatDeliveryDateForLanguage(
  isoDate: string,
  language: OrderLanguage,
  style: DateFormatStyle = 'full',
): string {
  const date = parseLocalDateISO(isoDate);
  const d = date.getDate();
  const m = date.getMonth() + 1;
  const y = date.getFullYear();

  if (language === 'cs') {
    const shortDate = `${d}. ${m}. ${y}`;
    if (style === 'short') return shortDate;
    const weekday = CS_WEEKDAYS[date.getDay()];
    return `${weekday} ${shortDate}`;
  }

  const shortDate = `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  if (style === 'short') return shortDate;
  const weekday = VI_WEEKDAYS[date.getDay()];
  return `${weekday}, ${shortDate}`;
}
