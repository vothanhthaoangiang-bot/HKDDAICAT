import type { BookPeriodKind } from '../types/ledger';

/**
 * Return local calendar date formatted as YYYY-MM-DD.
 * Avoids UTC offset bugs (e.g. 00:00–06:59 in Vietnam UTC+7 shifting to yesterday).
 */
export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getOffsetDateString(daysOffset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + daysOffset);
  return getLocalDateString(date);
}

export function generateId(prefix = 'TX'): string {
  return (
    prefix +
    Date.now().toString(36) +
    Math.random().toString(36).slice(2, 6).toUpperCase()
  );
}

export function formatNumber(value: number): string {
  return (Number.isFinite(Number(value)) ? Math.round(Number(value)) : 0).toLocaleString(
    'vi-VN'
  );
}

export function formatVND(value: number): string {
  return `${formatNumber(value)} ₫`;
}

export function formatCompactVND(value: number): string {
  const num = Number(value) || 0;
  if (Math.abs(num) >= 1_000_000_000) {
    return `${(num / 1_000_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tỷ`;
  }
  if (Math.abs(num) >= 1_000_000) {
    return `${(num / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr`;
  }
  if (Math.abs(num) >= 1_000) {
    return `${Math.round(num / 1_000)}k`;
  }
  return String(num);
}

export function formatDateVN(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-');
  return `${d}/${m}/${y}`;
}

export function formatDateShortVN(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [, m, d] = isoDate.split('-');
  return `${d}/${m}`;
}

export function formatDateTimeVN(isoDateTime: string): string {
  const dt = new Date(isoDateTime);
  if (Number.isNaN(dt.getTime())) return isoDateTime;
  return dt.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function isValidPositiveAmount(value: unknown): boolean {
  const num = Number(value);
  return Number.isFinite(num) && num > 0;
}

export function getPeriodRange(
  kind: BookPeriodKind,
  customFrom?: string,
  customTo?: string
): { from: string; to: string; label: string } {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const today = getLocalDateString(now);

  if (kind === 'month') {
    const start = `${y}-${String(m + 1).padStart(2, '0')}-01`;
    const lastDay = new Date(y, m + 1, 0).getDate();
    const end = `${y}-${String(m + 1).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return { from: start, to: end, label: `Tháng ${String(m + 1).padStart(2, '0')}/${y}` };
  }

  if (kind === 'quarter') {
    const q = Math.floor(m / 3);
    const startMonth = q * 3 + 1;
    const endMonth = startMonth + 2;
    const start = `${y}-${String(startMonth).padStart(2, '0')}-01`;
    const lastDay = new Date(y, endMonth, 0).getDate();
    const end = `${y}-${String(endMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
    return { from: start, to: end, label: `Quý ${q + 1}/${y}` };
  }

  if (kind === 'custom') {
    const from = customFrom || `${y}-01-01`;
    const to = customTo || today;
    return {
      from,
      to,
      label: `Từ ${formatDateVN(from)} đến ${formatDateVN(to)}`,
    };
  }

  return { from: `${y}-01-01`, to: `${y}-12-31`, label: `Năm ${y}` };
}

export function neutralizeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}
