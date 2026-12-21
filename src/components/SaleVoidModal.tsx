import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { SaleEntry } from '../types/ledger';
import { formatDateVN, formatVND } from '../lib/format';

interface SaleVoidModalProps {
  sale: SaleEntry | null;
  onClose: () => void;
  onConfirmVoid: (saleId: string, reason: string) => void;
}

export function SaleVoidModal({
  sale,
  onClose,
  onConfirmVoid,
}: SaleVoidModalProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!sale) return;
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
      setError('Vui lòng nhập lý do hủy giao dịch (bắt buộc).');
      return;
    }
    onConfirmVoid(sale.id, reason.trim());
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="void-sale-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-line bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h3 id="void-sale-title" className="text-base font-bold text-ink">
            Hủy giao dịch doanh thu
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại"
            className="rounded-md p-1 text-muted hover:bg-canvas hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 rounded-lg border border-line bg-canvas px-3.5 py-3 text-sm">
          <div className="font-semibold text-ink">{sale.desc}</div>
          <div className="mt-1 flex items-center justify-between text-xs text-muted">
            <span>
              {formatDateVN(sale.date)} · {sale.payment}
            </span>
            <span className="font-mono font-semibold text-ink tabular-nums">
              {formatVND(sale.amount)}
            </span>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-muted">
          Giao dịch sẽ được đánh dấu hủy và loại khỏi tổng doanh thu sổ S1a-HKD nhưng vẫn giữ lại trong nhật ký để đối chiếu.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="void-reason" className="mb-1.5 block text-xs font-semibold text-ink">
              Lý do hủy giao dịch (bắt buộc) *
            </label>
            <textarea
              id="void-reason"
              rows={2}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ví dụ: Ghi trùng ca sáng, khách hủy đơn..."
              className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              required
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] whitespace-nowrap rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas"
            >
              Đóng
            </button>
            <button
              type="submit"
              className="min-h-[40px] whitespace-nowrap rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
            >
              Xác nhận hủy
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
