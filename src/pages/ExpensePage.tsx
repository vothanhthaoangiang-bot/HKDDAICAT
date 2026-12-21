import { useMemo, useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import {
  Search,
  Pencil,
  Ban,
  FileText,
  FileSpreadsheet,
  Upload,
  Paperclip,
  Eye,
  Trash2,
} from 'lucide-react';
import {
  EXPENSE_CATEGORIES,
  PAYMENT_METHODS,
  type ExpenseCategory,
  type ExpenseEntry,
  type InvoiceAttachment,
  type LedgerDatabase,
  type PaymentMethod,
} from '../types/ledger';
import {
  formatDateVN,
  formatVND,
  getLocalDateString,
  isValidPositiveAmount,
} from '../lib/format';
import {
  ACCEPTED_INVOICE_TYPES,
  deleteInvoiceFile,
  formatFileSize,
  isImageMime,
  MAX_INVOICE_FILE_BYTES,
  saveInvoiceFile,
} from '../lib/invoiceFiles';
import { exportExpensesCSV, exportLedgerXLSX } from '../lib/export';

interface ExpensePageProps {
  db: LedgerDatabase;
  onAddExpense: (entry: {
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
  }) => void;
  onEditExpense: (expense: ExpenseEntry) => void;
  onVoidExpense: (expense: ExpenseEntry) => void;
  onPreviewAttachment: (att: InvoiceAttachment, label?: string) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function ExpensePage({
  db,
  onAddExpense,
  onEditExpense,
  onVoidExpense,
  onPreviewAttachment,
  onNotify,
}: ExpensePageProps) {
  const today = getLocalDateString();
  const [invoiceNo, setInvoiceNo] = useState('');
  const [invoiceDate, setInvoiceDate] = useState(today);
  const [date, setDate] = useState(today);
  const [location, setLocation] = useState(db.locations[0]?.id ?? 'loc-main');
  const [supplier, setSupplier] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState<ExpenseCategory>('Nguyên liệu');
  const [amount, setAmount] = useState('');
  const [payment, setPayment] = useState<PaymentMethod>('Tiền mặt');
  const [note, setNote] = useState('');

  // Invoice file upload state
  const [attachment, setAttachment] = useState<InvoiceAttachment | null>(null);
  const [thumbUrl, setThumbUrl] = useState<string | null>(null);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [showVoided, setShowVoided] = useState(false);

  const safeLocation = db.locations.some((l) => l.id === location)
    ? location
    : db.locations[0]?.id ?? 'loc-main';

  const clearPendingThumb = () => {
    if (thumbUrl) {
      URL.revokeObjectURL(thumbUrl);
      setThumbUrl(null);
    }
  };

  const processSelectedFile = async (file: File) => {
    if (file.size > MAX_INVOICE_FILE_BYTES) {
      onNotify('error', 'Dung lượng tệp vượt quá 10 MB. Vui lòng chọn tệp nhỏ hơn.');
      return;
    }

    setUploadingFile(true);
    try {
      // Remove previous unsaved upload if replacing
      if (attachment) {
        deleteInvoiceFile(attachment.id).catch(() => {});
        clearPendingThumb();
      }
      const savedMeta = await saveInvoiceFile(file);
      setAttachment(savedMeta);
      if (isImageMime(savedMeta.type, savedMeta.name)) {
        setThumbUrl(URL.createObjectURL(file));
      }
      onNotify('success', `Đã đính kèm tệp "${savedMeta.name}".`);
    } catch (err) {
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Không thể tải tệp hóa đơn.'
      );
    } finally {
      setUploadingFile(false);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (!file) return;
    await processSelectedFile(file);
  };

  const handleDrop = async (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await processSelectedFile(file);
  };

  const handleRemoveAttachment = () => {
    if (attachment) {
      deleteInvoiceFile(attachment.id).catch(() => {});
    }
    clearPendingThumb();
    setAttachment(null);
  };

  const resetForm = (deleteUnsavedFile = false) => {
    const nowDate = getLocalDateString();
    if (deleteUnsavedFile && attachment) {
      deleteInvoiceFile(attachment.id).catch(() => {});
    }
    clearPendingThumb();
    setAttachment(null);
    setInvoiceNo('');
    setInvoiceDate(nowDate);
    setDate(nowDate);
    setSupplier('');
    setDesc('');
    setAmount('');
    setNote('');
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!isValidPositiveAmount(numAmount)) {
      onNotify('error', 'Số tiền chi phí phải lớn hơn 0 và không được là số âm.');
      return;
    }
    if (!invoiceDate) {
      onNotify('error', 'Vui lòng chọn ngày hóa đơn.');
      return;
    }
    onAddExpense({
      date: date || invoiceDate,
      invoiceNo: invoiceNo.trim(),
      invoiceDate,
      location: safeLocation,
      supplier: supplier.trim(),
      desc: desc.trim() || 'Chi phí mua vào',
      category,
      amount: Math.round(numAmount),
      payment,
      note: note.trim(),
      invoiceAttachment: attachment ?? undefined,
    });
    resetForm(false);
  };

  const locMap = useMemo(
    () => new Map(db.locations.map((l) => [l.id, l.name])),
    [db.locations]
  );

  const activeExpenses = useMemo(
    () => db.expenses.filter((x) => !x.voided),
    [db.expenses]
  );

  const summary = useMemo(() => {
    const currentMonth = today.slice(0, 7);
    const currentYear = today.slice(0, 4);
    let todayTotal = 0;
    let monthTotal = 0;
    let yearTotal = 0;
    let attachedCount = 0;

    for (const x of activeExpenses) {
      if (x.invoiceDate === today) todayTotal += x.amount;
      if (x.invoiceDate.startsWith(currentMonth)) monthTotal += x.amount;
      if (x.invoiceDate.startsWith(currentYear)) yearTotal += x.amount;
      if (x.invoiceAttachment) attachedCount += 1;
    }

    return {
      todayTotal,
      monthTotal,
      yearTotal,
      count: activeExpenses.length,
      attachedCount,
    };
  }, [activeExpenses, today]);

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.expenses
      .filter((x) => {
        if (!showVoided && x.voided) return false;
        if (filterFrom && x.invoiceDate < filterFrom) return false;
        if (filterTo && x.invoiceDate > filterTo) return false;
        if (filterCategory && x.category !== filterCategory) return false;
        if (
          q &&
          !x.invoiceNo.toLowerCase().includes(q) &&
          !x.supplier.toLowerCase().includes(q) &&
          !x.desc.toLowerCase().includes(q) &&
          !x.note.toLowerCase().includes(q) &&
          !(x.invoiceAttachment?.name.toLowerCase().includes(q))
        ) {
          return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          b.invoiceDate.localeCompare(a.invoiceDate) ||
          b.createdAt.localeCompare(a.createdAt)
      );
  }, [db.expenses, showVoided, filterFrom, filterTo, filterCategory, searchQuery]);

  const filteredActiveSum = useMemo(
    () => filteredExpenses.filter((x) => !x.voided).reduce((acc, x) => acc + x.amount, 0),
    [filteredExpenses]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Chi phí mua vào
        </h1>
        <p className="text-sm text-muted">
          Ghi nhận hóa đơn mua nguyên liệu, hàng hóa và chi phí vận hành kèm số hóa đơn, ngày chứng từ và tệp hóa đơn đính kèm.
        </p>
      </div>

      {/* 4-Column Expense KPI Strip */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" aria-label="Tổng hợp chi phí">
        <div className="rounded-xl border border-line bg-surface p-4 lg:p-5">
          <div className="text-xs font-medium text-muted">Chi phí hôm nay</div>
          <div className="mt-2 font-mono text-lg font-bold text-ink tabular-nums lg:text-2xl">
            {formatVND(summary.todayTotal)}
          </div>
          <div className="mt-1 text-xs text-muted">{formatDateVN(today)}</div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4 lg:p-5">
          <div className="text-xs font-medium text-muted">Chi phí tháng này</div>
          <div className="mt-2 font-mono text-lg font-bold text-ink tabular-nums lg:text-2xl">
            {formatVND(summary.monthTotal)}
          </div>
          <div className="mt-1 text-xs text-muted">
            Tháng {today.slice(5, 7)}/{today.slice(0, 4)}
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4 lg:p-5">
          <div className="text-xs font-medium text-muted">Lũy kế năm {today.slice(0, 4)}</div>
          <div className="mt-2 font-mono text-lg font-bold text-ink tabular-nums lg:text-2xl">
            {formatVND(summary.yearTotal)}
          </div>
          <div className="mt-1 text-xs text-muted">Chưa tính khoản đã hủy</div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4 lg:p-5">
          <div className="text-xs font-medium text-muted">Khoản chi hợp lệ</div>
          <div className="mt-2 font-mono text-lg font-bold text-forest-900 tabular-nums lg:text-2xl">
            {summary.count.toLocaleString('vi-VN')}
          </div>
          <div className="mt-1 text-xs text-muted">
            {summary.attachedCount} có tệp hóa đơn
          </div>
        </div>
      </section>

      {/* Purchase Entry Form */}
      <section className="rounded-xl border border-line bg-surface p-5">
        <h2 className="border-b border-line pb-3 text-base font-bold text-ink">
          Ghi nhận hóa đơn mua vào
        </h2>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Primary Invoice Info Row */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="exp-inv-no" className="mb-1.5 block text-xs font-semibold text-ink">
                Số hóa đơn
              </label>
              <input
                id="exp-inv-no"
                type="text"
                value={invoiceNo}
                onChange={(e) => setInvoiceNo(e.target.value)}
                placeholder="VD: HD-001245"
                className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="exp-inv-date" className="mb-1.5 block text-xs font-semibold text-ink">
                Ngày hóa đơn *
              </label>
              <input
                id="exp-inv-date"
                type="date"
                value={invoiceDate}
                onChange={(e) => {
                  const val = e.target.value;
                  setInvoiceDate(val);
                  setDate(val);
                }}
                className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
                required
              />
            </div>
            <div>
              <label htmlFor="exp-date" className="mb-1.5 block text-xs font-semibold text-ink">
                Ngày ghi sổ
              </label>
              <input
                id="exp-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="exp-supplier" className="mb-1.5 block text-xs font-semibold text-ink">
                Nhà cung cấp
              </label>
              <input
                id="exp-supplier"
                type="text"
                value={supplier}
                onChange={(e) => setSupplier(e.target.value)}
                placeholder="Ví dụ: Công ty TNHH Cà phê Ban Mê"
                className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="exp-loc" className="mb-1.5 block text-xs font-semibold text-ink">
                Điểm kinh doanh
              </label>
              <select
                id="exp-loc"
                value={safeLocation}
                onChange={(e) => setLocation(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              >
                {db.locations.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label htmlFor="exp-desc" className="mb-1.5 block text-xs font-semibold text-ink">
                Nội dung mua vào / Diễn giải
              </label>
              <input
                id="exp-desc"
                type="text"
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
                placeholder="Ví dụ: Mua cà phê hạt, sữa đặc, ly giấy..."
                className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="exp-category" className="mb-1.5 block text-xs font-semibold text-ink">
                Phân loại chi phí
              </label>
              <select
                id="exp-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
                className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              >
                {EXPENSE_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-baseline justify-between">
                <label htmlFor="exp-amount" className="text-xs font-semibold text-ink">
                  Số tiền (VNĐ) *
                </label>
                {Number(amount) > 0 && (
                  <span className="font-mono text-xs font-semibold text-forest-800 tabular-nums">
                    {formatVND(Number(amount))}
                  </span>
                )}
              </div>
              <input
                id="exp-amount"
                type="number"
                min="0"
                step="1000"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-base font-semibold text-ink tabular-nums"
                required
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-ink">
                Phương thức thanh toán
              </span>
              <div className="grid grid-cols-3 gap-2">
                {PAYMENT_METHODS.map((pm) => {
                  const active = payment === pm;
                  return (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setPayment(pm)}
                      className={`min-h-[44px] whitespace-nowrap rounded-lg border px-2 py-2 text-xs font-semibold transition-colors sm:text-sm ${
                        active
                          ? 'border-forest-900 bg-forest-900 text-white'
                          : 'border-line bg-white text-ink hover:bg-canvas'
                      }`}
                    >
                      {pm}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Invoice File Upload Dropzone */}
          <div>
            <span className="mb-1.5 block text-xs font-semibold text-ink">
              Tệp hóa đơn đính kèm (Ảnh JPG/PNG/WEBP, PDF hoặc XML · tối đa 10 MB)
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_INVOICE_TYPES}
              onChange={handleFileChange}
              className="hidden"
              id="exp-invoice-file"
            />

            {!attachment ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed px-4 py-5 text-center transition-colors ${
                  isDragging
                    ? 'border-forest-700 bg-forest-50'
                    : 'border-line bg-canvas/50 hover:border-forest-700/60 hover:bg-forest-50/40'
                }`}
              >
                <Upload className="h-5 w-5 text-forest-800" aria-hidden="true" />
                <div className="text-sm font-semibold text-ink">
                  {uploadingFile
                    ? 'Đang tải tệp lên...'
                    : 'Chọn tệp hóa đơn hoặc kéo thả vào đây'}
                </div>
                <div className="text-xs text-muted">
                  Tệp được lưu cục bộ trên trình duyệt này (IndexedDB) để xem lại và tải xuống
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-forest-50/60 px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  {thumbUrl ? (
                    <img
                      src={thumbUrl}
                      alt={attachment.name}
                      className="h-12 w-12 shrink-0 rounded-md border border-line bg-white object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md border border-line bg-white text-forest-900">
                      <Paperclip className="h-4 w-4" aria-hidden="true" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-ink">
                      {attachment.name}
                    </div>
                    <div className="text-xs text-muted">
                      {formatFileSize(attachment.size)} · Sẵn sàng lưu kèm hóa đơn
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onPreviewAttachment(
                        attachment,
                        invoiceNo ? `HĐ: ${invoiceNo}` : undefined
                      )
                    }
                    className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-md border border-line bg-white px-2.5 py-1 text-xs font-semibold text-forest-900 hover:bg-canvas"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    Xem
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-md border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink hover:bg-canvas"
                  >
                    Đổi tệp
                  </button>
                  <button
                    type="button"
                    onClick={handleRemoveAttachment}
                    className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Gỡ
                  </button>
                </div>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="exp-note" className="mb-1.5 block text-xs font-semibold text-ink">
              Ghi chú
            </label>
            <input
              id="exp-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ghi chú thêm về lô hàng, bảo hành, công nợ..."
              className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="submit"
              disabled={uploadingFile}
              className="min-h-[44px] whitespace-nowrap rounded-lg bg-gold-500 px-6 py-2.5 text-sm font-bold text-forest-950 transition-colors hover:bg-gold-400 disabled:opacity-60"
            >
              Lưu chi phí
            </button>
            <button
              type="button"
              onClick={() => resetForm(true)}
              className="min-h-[44px] whitespace-nowrap rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:bg-canvas"
            >
              Làm mới
            </button>
          </div>
        </form>
      </section>

      {/* Filterable Expense Table */}
      <section className="rounded-xl border border-line bg-surface">
        <div className="border-b border-line p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-ink">Danh sách hóa đơn mua vào</h2>
              <p className="mt-0.5 text-xs text-muted tabular-nums">
                {filteredExpenses.filter((x) => !x.voided).length} khoản chi hợp lệ · Tổng{' '}
                <strong className="font-mono text-ink">
                  {formatVND(filteredActiveSum)}
                </strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="mr-2 inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-muted select-none">
                <input
                  type="checkbox"
                  checked={showVoided}
                  onChange={(e) => setShowVoided(e.target.checked)}
                  className="h-4 w-4 rounded border-line accent-forest-900"
                />
                Hiện khoản đã hủy
              </label>
              <button
                type="button"
                onClick={() => {
                  exportExpensesCSV(
                    db,
                    filteredExpenses.filter((x) => !x.voided),
                    filterFrom && filterTo ? `${filterFrom}_${filterTo}` : ''
                  );
                  onNotify('success', 'Đã xuất tệp CSV chi phí mua vào.');
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink hover:bg-canvas"
              >
                <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                Xuất CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  exportLedgerXLSX(
                    db,
                    db.sales.filter((s) => !s.voided),
                    {
                      locationLabel: 'Tất cả điểm bán',
                      periodLabel:
                        filterFrom && filterTo
                          ? `${formatDateVN(filterFrom)} – ${formatDateVN(filterTo)}`
                          : `Năm ${today.slice(0, 4)}`,
                    },
                    filteredExpenses.filter((x) => !x.voided)
                  );
                  onNotify('success', 'Đã xuất Excel gồm bảng kê chi phí mua vào.');
                }}
                className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-forest-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-800"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
                Xuất Excel
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Tìm số HĐ, NCC, tên tệp..."
                aria-label="Tìm chi phí mua vào"
                className="min-h-[40px] w-full rounded-lg border border-line bg-white py-2 pr-3 pl-9 text-sm text-ink"
              />
            </div>
            <input
              type="date"
              value={filterFrom}
              onChange={(e) => setFilterFrom(e.target.value)}
              aria-label="Từ ngày hóa đơn"
              className="min-h-[40px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            />
            <input
              type="date"
              value={filterTo}
              onChange={(e) => setFilterTo(e.target.value)}
              aria-label="Đến ngày hóa đơn"
              className="min-h-[40px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            />
            <select
              value={filterCategory}
              onChange={(e) => setFilterCategory(e.target.value)}
              aria-label="Lọc phân loại chi phí"
              className="min-h-[40px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            >
              <option value="">Tất cả phân loại</option>
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line bg-forest-50 text-left text-xs font-semibold text-forest-900">
                <th className="whitespace-nowrap px-5 py-3">Ngày HĐ</th>
                <th className="whitespace-nowrap px-5 py-3">Số hóa đơn</th>
                <th className="px-5 py-3">Nhà cung cấp & Nội dung</th>
                <th className="whitespace-nowrap px-5 py-3">Tệp HĐ</th>
                <th className="whitespace-nowrap px-5 py-3 text-right">Số tiền</th>
                <th className="whitespace-nowrap px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredExpenses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-muted">
                    Chưa có chi phí mua vào phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                filteredExpenses.map((x) => (
                  <tr
                    key={x.id}
                    className={`transition-colors ${
                      x.voided ? 'bg-red-50/35 text-muted' : 'hover:bg-canvas/60'
                    }`}
                  >
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-muted tabular-nums">
                      <div>{formatDateVN(x.invoiceDate)}</div>
                      {x.date !== x.invoiceDate && (
                        <div className="text-[11px] opacity-75">
                          Ghi: {formatDateVN(x.date)}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs font-semibold text-forest-900">
                      {x.invoiceNo || <span className="font-normal text-muted">—</span>}
                    </td>
                    <td className="px-5 py-3">
                      <div className={`font-medium ${x.voided ? 'line-through' : 'text-ink'}`}>
                        {x.desc}
                      </div>
                      <div className="mt-0.5 text-xs text-muted">
                        {x.supplier ? `${x.supplier} · ` : ''}
                        {x.category} · {x.payment} · {locMap.get(x.location) ?? x.location}
                        {x.note ? ` · ${x.note}` : ''}
                      </div>
                      {x.voided && (
                        <div className="mt-1 text-xs font-medium text-red-700">
                          Đã hủy: {x.voidReason || 'Không ghi lý do'}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3">
                      {x.invoiceAttachment ? (
                        <button
                          type="button"
                          onClick={() =>
                            onPreviewAttachment(
                              x.invoiceAttachment!,
                              x.invoiceNo
                                ? `HĐ: ${x.invoiceNo} · ${formatDateVN(x.invoiceDate)}`
                                : formatDateVN(x.invoiceDate)
                            )
                          }
                          title={x.invoiceAttachment.name}
                          className="inline-flex min-h-[32px] max-w-[140px] items-center gap-1.5 rounded-md border border-line bg-forest-50 px-2.5 py-1 text-xs font-semibold text-forest-900 hover:bg-forest-100"
                        >
                          <Paperclip className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span className="truncate">Xem tệp</span>
                        </button>
                      ) : (
                        <span className="text-xs text-muted">—</span>
                      )}
                    </td>
                    <td
                      className={`whitespace-nowrap px-5 py-3 text-right font-mono font-semibold tabular-nums ${
                        x.voided ? 'text-muted line-through' : 'text-ink'
                      }`}
                    >
                      {formatVND(x.amount)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      {x.voided ? (
                        <span className="text-xs font-medium text-red-700">Đã hủy</span>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditExpense(x)}
                            className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-md border border-line bg-white px-2.5 py-1 text-xs font-semibold text-forest-900 hover:bg-forest-50"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => onVoidExpense(x)}
                            className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                          >
                            <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                            Hủy
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
