import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  PAYMENT_METHODS,
  type BusinessLocation,
  type PaymentMethod,
  type SaleEntry,
} from '../types/ledger';
import { formatVND, isValidPositiveAmount } from '../lib/format';

interface SaleEditModalProps {
  sale: SaleEntry | null;
  locations: BusinessLocation[];
  onClose: () => void;
  onSave: (
    saleId: string,
    updates: {
      date: string;
      location: string;
      desc: string;
      amount: number;
      payment: PaymentMethod;
      ref: string;
      note: string;
    },
    reason: string
  ) => void;
}

export function SaleEditModal({
  sale,
  locations,
  onClose,
  onSave,
}: SaleEditModalProps) {
  const [date, setDate] = useState('');
  const [location, setLocation] = useState('');
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [payment, setPayment] = useState<PaymentMethod>('Tiền mặt');
  const [ref, setRef] = useState('');
  const [note, setNote] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!sale) return;
    setDate(sale.date);
    setLocation(sale.location);
    setDesc(sale.desc);
    setAmount(String(sale.amount));
    setPayment(sale.payment);
    setRef(sale.ref);
    setNote(sale.note);
    setReason('');
    setError('');
  }, [sale]);

  useEffect(() => {
    if (!sale) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [sale, onClose]);

  if (!sale) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Vui lòng nhập lý do điều chỉnh (bắt buộc lưu nhật ký).');
      return;
    }
    const parsedAmount = Number(amount);
    if (!isValidPositiveAmount(parsedAmount)) {
      setError('Số tiền phải lớn hơn 0 và không được là số âm.');
      return;
    }
    onSave(
      sale.id,
      {
        date: date || sale.date,
        location: location || sale.location,
        desc: desc.trim() || 'Doanh thu bán hàng hóa, dịch vụ',
        amount: Math.round(parsedAmount),
        payment,
        ref: ref.trim(),
        note: note.trim(),
      },
      reason.trim()
    );
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-sale-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-line bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <h3 id="edit-sale-title" className="text-base font-bold text-ink">
              Điều chỉnh giao dịch
            </h3>
            <p className="mt-1 font-mono text-xs text-muted">
              Mã: {sale.id} · Số tiền gốc: {formatVND(sale.amount)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="rounded-md p-1 text-muted hover:bg-canvas hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-date" className="mb-1.5 block text-xs font-semibold text-ink">
                Ngày ghi sổ
              </label>
              <input
                id="edit-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
                required
              />
            </div>
            <div>
              <label htmlFor="edit-loc" className="mb-1.5 block text-xs font-semibold text-ink">
                Điểm kinh doanh
              </label>
              <select
                id="edit-loc"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              >
                {locations.map((loc) => (
                  <option key={loc.id} value={loc.id}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="edit-desc" className="mb-1.5 block text-xs font-semibold text-ink">
              Diễn giải
            </label>
            <input
              id="edit-desc"
              type="text"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-amount" className="mb-1.5 block text-xs font-semibold text-ink">
                Số tiền mới (VNĐ)
              </label>
              <input
                id="edit-amount"
                type="number"
                min="1"
                step="1000"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm text-ink tabular-nums"
                required
              />
            </div>
            <div>
              <label htmlFor="edit-payment" className="mb-1.5 block text-xs font-semibold text-ink">
                Phương thức thanh toán
              </label>
              <select
                id="edit-payment"
                value={payment}
                onChange={(e) => setPayment(e.target.value as PaymentMethod)}
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {pm}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="edit-ref" className="mb-1.5 block text-xs font-semibold text-ink">
              Mã chứng từ / đối chiếu HĐĐT
            </label>
            <input
              id="edit-ref"
              type="text"
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              placeholder="Không bắt buộc"
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            />
          </div>

          <div>
            <label htmlFor="edit-note" className="mb-1.5 block text-xs font-semibold text-ink">
              Ghi chú
            </label>
            <textarea
              id="edit-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            />
          </div>

          <div>
            <label htmlFor="edit-reason" className="mb-1.5 block text-xs font-semibold text-red-800">
              Lý do điều chỉnh (bắt buộc) *
            </label>
            <input
              id="edit-reason"
              type="text"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ví dụ: Nhập nhầm số tiền bill bàn 3"
              className="min-h-[42px] w-full rounded-lg border border-amber-300 bg-amber-50/40 px-3 py-2 text-sm text-ink"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-line pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] whitespace-nowrap rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas"
            >
              Hủy
            </button>
            <button
              type="submit"
              className="min-h-[40px] whitespace-nowrap rounded-lg bg-forest-900 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800"
            >
              Lưu điều chỉnh
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
