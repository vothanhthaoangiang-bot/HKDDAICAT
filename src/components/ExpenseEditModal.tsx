import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { X, Upload, Eye, Trash2, Paperclip } from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  type BusinessLocation,
  type ExpenseCategory,
  type ExpenseEntry,
  type InvoiceAttachment,
  type PaymentMethod,
} from '../types/ledger';
import { formatVND, isValidPositiveAmount } from '../lib/format';
import {
  ACCEPTED_INVOICE_TYPES,
  formatFileSize,
  MAX_INVOICE_FILE_BYTES,
  saveInvoiceFile,
} from '../lib/invoiceFiles';

interface ExpenseEditModalProps {
  expense: ExpenseEntry | null;
  locations: BusinessLocation[];
  onClose: () => void;
  onPreviewAttachment: (att: InvoiceAttachment, label?: string) => void;
  onSave: (
    expenseId: string,
    updates: {
      date: string;
      invoiceNo: string;
      invoiceDate: string;
      location: string;
      supplier: string;
      desc: string;
      category: ExpenseCategory;
      amount: number;
      payment: PaymentMethod;
      note: string;
      invoiceAttachment?: InvoiceAttachment;
    },
    reason: string
  ) => void;
}

export function ExpenseEditModal({
  expense,
  locations,
  onClose,
  onPreviewAttachment,
  onSave,
}: ExpenseEditModalProps) {
  const [date, setDate] = useState('');
  const [invoiceNo, setInvoiceNo] = useState('');
  const [invoiceDate, setInvoiceDate] = useState('');
  const [location, setLocation] = useState('');
  const [supplier, setSupplier] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Nguyên liệu');
  const [amount, setAmount] = useState('');
  const [payment, setPayment] = useState<PaymentMethod>('Tiền mặt');
  const [note, setNote] = useState('');
  const [attachment, setAttachment] = useState<InvoiceAttachment | undefined>(undefined);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!expense) return;
    setDate(expense.date);
    setInvoiceNo(expense.invoiceNo);
    setInvoiceDate(expense.invoiceDate);
    setLocation(expense.location);
    setSupplier(expense.supplier);
    setDesc(expense.desc);
    setCategory(expense.category);
    setAmount(String(expense.amount));
    setPayment(expense.payment);
    setNote(expense.note);
    setAttachment(expense.invoiceAttachment);
    setUploadingFile(false);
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

  const handleFilePick = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file) return;
    if (file.size > MAX_INVOICE_FILE_BYTES) {
      setError('Dung lượng tệp vượt quá 10 MB.');
      return;
    }
    setUploadingFile(true);
    setError('');
    try {
      const saved = await saveInvoiceFile(file);
      setAttachment(saved);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tải tệp lên.');
    } finally {
      setUploadingFile(false);
    }
  };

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
      expense.id,
      {
        date: date || expense.date,
        invoiceNo: invoiceNo.trim(),
        invoiceDate: invoiceDate || date || expense.invoiceDate,
        location: location || expense.location,
        supplier: supplier.trim(),
        desc: desc.trim() || 'Chi phí mua vào',
        category,
        amount: Math.round(parsedAmount),
        payment,
        note: note.trim(),
        invoiceAttachment: attachment,
      },
      reason.trim()
    );
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-expense-title"
      onClick={onClose}
    >
      <div
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-line bg-surface p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div>
            <h3 id="edit-expense-title" className="text-base font-bold text-ink">
              Điều chỉnh chi phí mua vào
            </h3>
            <p className="mt-1 font-mono text-xs text-muted">
              Mã: {expense.id} · Số tiền gốc: {formatVND(expense.amount)}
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
              <label htmlFor="edit-exp-inv-no" className="mb-1.5 block text-xs font-semibold text-ink">
                Số hóa đơn
              </label>
              <input
                id="edit-exp-inv-no"
                type="text"
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
                placeholder="VD: HD-001245"
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="edit-exp-inv-date" className="mb-1.5 block text-xs font-semibold text-ink">
                Ngày hóa đơn
              </label>
              <input
                id="edit-exp-inv-date"
                type="date"
                value={invoiceDate}
                onChange={(e) => setInvoiceDate(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-exp-date" className="mb-1.5 block text-xs font-semibold text-ink">
                Ngày ghi sổ
              </label>
              <input
                id="edit-exp-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
                required
              />
            </div>
            <div>
              <label htmlFor="edit-exp-loc" className="mb-1.5 block text-xs font-semibold text-ink">
                Điểm kinh doanh
              </label>
              <select
                id="edit-exp-loc"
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

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-exp-supplier" className="mb-1.5 block text-xs font-semibold text-ink">
                Nhà cung cấp
              </label>
              <input
                id="edit-exp-supplier"
                type="text"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="Tên đơn vị bán hàng"
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="edit-exp-cat" className="mb-1.5 block text-xs font-semibold text-ink">
                Phân loại chi phí
              </label>
              <select
                id="edit-exp-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="edit-exp-desc" className="mb-1.5 block text-xs font-semibold text-ink">
              Nội dung mua vào / Diễn giải
            </label>
            <input
              id="edit-exp-desc"
              type="text"
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="edit-exp-amount" className="mb-1.5 block text-xs font-semibold text-ink">
                Số tiền (VNĐ)
              </label>
              <input
                id="edit-exp-amount"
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
              <label htmlFor="edit-exp-payment" className="mb-1.5 block text-xs font-semibold text-ink">
                Phương thức thanh toán
              </label>
              <select
                id="edit-exp-payment"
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
            <span className="mb-1.5 block text-xs font-semibold text-ink">
              Tệp hóa đơn đính kèm (Ảnh / PDF / XML · tối đa 10 MB)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_INVOICE_TYPES}
              onChange={handleFilePick}
              className="hidden"
              id="edit-exp-file"
            />
            {!attachment ? (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploadingFile}
                className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-dashed border-line bg-canvas/50 px-3 py-2 text-xs font-semibold text-forest-900 hover:border-forest-700 hover:bg-forest-50"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                {uploadingFile ? 'Đang tải tệp...' : 'Chọn tệp hóa đơn để đính kèm'}
              </button>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-forest-50/60 px-3 py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Paperclip className="h-4 w-4 shrink-0 text-forest-800" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-ink">
                      {attachment.name}
                    </div>
                    <div className="text-[11px] text-muted">
                      {formatFileSize(attachment.size)}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onPreviewAttachment(
                        attachment,
                        invoiceNo ? `HĐ: ${invoiceNo}` : undefined
                      )
                    }
                    className="inline-flex min-h-[30px] items-center gap-1 rounded border border-line bg-white px-2 py-1 text-[11px] font-semibold text-forest-900 hover:bg-canvas"
                  >
                    <Eye className="h-3 w-3" aria-hidden="true" />
                    Xem
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[30px] items-center rounded border border-line bg-white px-2 py-1 text-[11px] font-semibold text-ink hover:bg-canvas"
                  >
                    Đổi
                  </button>
                  <button
                    type="button"
                    onClick={() => setAttachment(undefined)}
                    aria-label="Gỡ tệp hóa đơn"
                    className="inline-flex min-h-[30px] items-center rounded border border-red-200 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="edit-exp-note" className="mb-1.5 block text-xs font-semibold text-ink">
              Ghi chú
            </label>
            <textarea
              id="edit-exp-note"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            />
          </div>

          <div>
            <label htmlFor="edit-exp-reason" className="mb-1.5 block text-xs font-semibold text-red-800">
              Lý do điều chỉnh (bắt buộc) *
            </label>
            <input
              id="edit-exp-reason"
              type="text"
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                if (error) setError('');
              }}
              placeholder="Ví dụ: Cập nhật lại số hóa đơn từ nhà cung cấp"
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
              disabled={uploadingFile}
              className="min-h-[40px] whitespace-nowrap rounded-lg bg-forest-900 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800 disabled:opacity-60"
            >
              Lưu điều chỉnh
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
