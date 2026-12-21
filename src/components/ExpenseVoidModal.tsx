import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { ExpenseEntry } from '../types/ledger';
import { formatDateVN, formatVND } from '../lib/format';

interface ExpenseVoidModalProps {
  expense: ExpenseEntry | null;
  onClose: () => void;
  onConfirmVoid: (expenseId: string, reason: string) => void;
}

export function ExpenseVoidModal({
  expense,
  onClose,
  onConfirmVoid,
}: ExpenseVoidModalProps) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!expense) return;
    setReason('');
    setError('');
  }, [expense]);

  useEffect(() => {
    if (!expense) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [expense, onClose]);

  if (!expense) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!reason.trim()) {
      setError('Vui lòng nhập lý do hủy chi phí (bắt buộc).');
      return;
    }
    onConfirmVoid(expense.id, reason.trim());
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="void-expense-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-xl border border-line bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <h3 id="void-expense-title" className="text-base font-bold text-ink">
            Hủy khoản chi phí mua vào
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
          <div className="font-semibold text-ink">{expense.desc}</div>
          <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <span>
              {expense.invoiceNo ? `HĐ: ${expense.invoiceNo} · ` : ''}
              {formatDateVN(expense.invoiceDate)}
            </span>
            <span className="font-mono font-semibold text-ink tabular-nums">
              {formatVND(expense.amount)}
            </span>
          </div>
        </div>

        <p className="mt-3 text-xs leading-relaxed text-muted">
          Khoản chi phí sẽ được đánh dấu hủy và loại khỏi tổng hợp nhưng vẫn lưu lại trong nhật ký đối chiếu.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="void-exp-reason" className="mb-1.5 block text-xs font-semibold text-ink">
              Lý do hủy (bắt buộc) *
            </label>
            <textarea
              id="void-exp-reason"
              rows={2}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ví dụ: Nhập trùng hóa đơn mua hàng..."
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
