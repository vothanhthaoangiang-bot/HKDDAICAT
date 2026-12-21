import { useMemo, useRef, useState, type FormEvent } from 'react';
import { Minus, Plus, Search, Pencil, Ban } from 'lucide-react';
import {
  PAYMENT_METHODS,
  type LedgerDatabase,
  type MenuItem,
  type PaymentMethod,
  type SaleEntry,
} from '../types/ledger';
import {
  formatDateVN,
  formatVND,
  getLocalDateString,
  isValidPositiveAmount,
} from '../lib/format';

interface SaleEntryPageProps {
  db: LedgerDatabase;
  onAddSale: (entry: {
    date: string;
    location: string;
    desc: string;
    amount: number;
    payment: PaymentMethod;
    ref: string;
    note: string;
  }) => void;
  onAddShift: (shift: {
    date: string;
    location: string;
    name: string;
    cash: number;
    bank: number;
    wallet: number;
  }) => void;
  onEditSale: (sale: SaleEntry) => void;
  onVoidSale: (sale: SaleEntry) => void;
  onValidationError: (msg: string) => void;
}

export function SaleEntryPage({
  db,
  onAddSale,
  onAddShift,
  onEditSale,
  onVoidSale,
  onValidationError,
}: SaleEntryPageProps) {
  const [entryTab, setEntryTab] = useState<'single' | 'shift'>('single');

  // Single sale state
  const [date, setDate] = useState(getLocalDateString());
  const [location, setLocation] = useState(db.locations[0]?.id ?? 'loc-main');
  const [desc, setDesc] = useState('');
  const [amount, setAmount] = useState('');
  const [selectedItem, setSelectedItem] = useState<MenuItem | null>(null);
  const [qty, setQty] = useState(1);
  const [payment, setPayment] = useState<PaymentMethod>('Tiền mặt');
  const [refCode, setRefCode] = useState('');
  const [note, setNote] = useState('');

  // Shift summary state
  const [shiftCash, setShiftCash] = useState('');
  const [shiftBank, setShiftBank] = useState('');
  const [shiftWallet, setShiftWallet] = useState('');
  const [shiftName, setShiftName] = useState('');

  // Transaction list filter state
  const [filterFrom, setFilterFrom] = useState('');
  const [filterTo, setFilterTo] = useState('');
  const [filterPayment, setFilterPayment] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [showVoided, setShowVoided] = useState(false);

  const amountInputRef = useRef<HTMLInputElement>(null);

  const safeLocation = db.locations.some((l) => l.id === location)
    ? location
    : db.locations[0]?.id ?? 'loc-main';

  const handleChooseMenu = (item: MenuItem) => {
    setEntryTab('single');
    setSelectedItem(item);
    setQty(1);
    setDesc(item.name);
    setAmount(String(item.price));
    amountInputRef.current?.focus();
  };

  const handleAdjustQty = (delta: number) => {
    const nextQty = Math.max(1, Math.min(999, qty + delta));
    setQty(nextQty);
    if (selectedItem) {
      setDesc(nextQty > 1 ? `${selectedItem.name} (x${nextQty})` : selectedItem.name);
      setAmount(String(selectedItem.price * nextQty));
    }
  };

  const resetSingleForm = () => {
    setDesc('');
    setAmount('');
    setSelectedItem(null);
    setQty(1);
    setRefCode('');
    setNote('');
    setDate(getLocalDateString());
  };

  const handleSaveSingle = (e: FormEvent) => {
    e.preventDefault();
    const numAmount = Number(amount);
    if (!isValidPositiveAmount(numAmount)) {
      onValidationError('Số tiền phải lớn hơn 0 và không được là số âm.');
      return;
    }
    onAddSale({
      date: date || getLocalDateString(),
      location: safeLocation,
      desc: desc.trim() || 'Doanh thu bán hàng hóa, dịch vụ',
      amount: Math.round(numAmount),
      payment,
      ref: refCode.trim(),
      note: note.trim(),
    });
    resetSingleForm();
  };

  const handleSaveShift = (e: FormEvent) => {
    e.preventDefault();
    const cash = Number(shiftCash || 0);
    const bank = Number(shiftBank || 0);
    const wallet = Number(shiftWallet || 0);
    if (cash < 0 || bank < 0 || wallet < 0 || !Number.isFinite(cash) || !Number.isFinite(bank) || !Number.isFinite(wallet)) {
      onValidationError('Không chấp nhận số tiền âm.');
      return;
    }
    if (cash + bank + wallet <= 0) {
      onValidationError('Nhập ít nhất một khoản doanh thu lớn hơn 0.');
      return;
    }
    onAddShift({
      date: date || getLocalDateString(),
      location: safeLocation,
      name: shiftName.trim() || 'Tổng hợp cuối ca',
      cash: Math.round(cash),
      bank: Math.round(bank),
      wallet: Math.round(wallet),
    });
    setShiftCash('');
    setShiftBank('');
    setShiftWallet('');
    setShiftName('');
  };

  const shiftTotal =
    Math.max(0, Number(shiftCash || 0)) +
    Math.max(0, Number(shiftBank || 0)) +
    Math.max(0, Number(shiftWallet || 0));

  const locMap = useMemo(
    () => new Map(db.locations.map((l) => [l.id, l.name])),
    [db.locations]
  );

  const filteredSales = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return db.sales
      .filter((s) => {
        if (!showVoided && s.voided) return false;
        if (filterFrom && s.date < filterFrom) return false;
        if (filterTo && s.date > filterTo) return false;
        if (filterPayment && s.payment !== filterPayment) return false;
        if (
          q &&
          !s.desc.toLowerCase().includes(q) &&
          !s.ref.toLowerCase().includes(q) &&
          !s.note.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      })
      .sort(
        (a, b) =>
          b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
      );
  }, [db.sales, showVoided, filterFrom, filterTo, filterPayment, searchQuery]);

  const filteredActiveSum = useMemo(
    () => filteredSales.filter((s) => !s.voided).reduce((a, s) => a + s.amount, 0),
    [filteredSales]
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">Nhập doanh thu</h1>
        <p className="text-sm text-muted">
          Chọn món nhanh để điền giá hoặc ghi tổng hợp doanh thu cuối ca theo từng phương thức thanh toán.
        </p>
      </div>

      {/* Entry Workspace */}
      <div className="grid grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
        {/* Quick Menu Selection */}
        <section className="flex flex-col rounded-xl border border-line bg-surface p-5 lg:col-span-5">
          <h2 className="text-base font-bold text-ink">Chọn món nhanh</h2>
          <p className="mt-0.5 text-xs text-muted">
            Chạm vào món để điền nhanh giá mặc định sang biểu mẫu bên cạnh.
          </p>

          {db.items.length === 0 ? (
            <div className="mt-6 flex flex-1 items-center justify-center rounded-lg border border-dashed border-line px-4 py-10 text-center text-xs text-muted">
              Chưa có danh mục món. Thêm món trong mục Thiết lập.
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-2 gap-2.5">
              {db.items.map((item) => {
                const isSelected = selectedItem?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleChooseMenu(item)}
                    className={`flex min-h-[74px] flex-col items-start justify-between rounded-lg border px-3.5 py-3 text-left transition-colors ${
                      isSelected
                        ? 'border-forest-700 bg-forest-50'
                        : 'border-line bg-canvas/50 hover:border-forest-700/50 hover:bg-forest-50/50'
                    }`}
                  >
                    <span className="text-sm font-semibold leading-snug text-ink">
                      {item.name}
                    </span>
                    <span className="font-mono text-xs font-medium text-forest-800 tabular-nums">
                      {formatVND(item.price)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {selectedItem && entryTab === 'single' && (
            <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-ink">
                  Số lượng: {selectedItem.name}
                </div>
                <div className="font-mono text-xs text-muted tabular-nums">
                  Đơn giá {formatVND(selectedItem.price)}
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleAdjustQty(-1)}
                  aria-label="Giảm số lượng"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink hover:bg-canvas"
                >
                  <Minus className="h-4 w-4" aria-hidden="true" />
                </button>
                <span className="w-8 text-center font-mono text-sm font-bold tabular-nums">
                  {qty}
                </span>
                <button
                  type="button"
                  onClick={() => handleAdjustQty(1)}
                  aria-label="Tăng số lượng"
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink hover:bg-canvas"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Sale / Shift Form */}
        <section className="rounded-xl border border-line bg-surface p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <h2 className="text-base font-bold text-ink">Ghi nhận doanh thu</h2>
            <div className="flex items-center gap-1 rounded-lg bg-canvas p-1">
              <button
                type="button"
                onClick={() => setEntryTab('single')}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  entryTab === 'single'
                    ? 'bg-white text-forest-900 shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Ghi từng giao dịch
              </button>
              <button
                type="button"
                onClick={() => setEntryTab('shift')}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  entryTab === 'shift'
                    ? 'bg-white text-forest-900 shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                Tổng hợp cuối ca
              </button>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="sale-date" className="mb-1.5 block text-xs font-semibold text-ink">
                Ngày ghi sổ
              </label>
              <input
                id="sale-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="sale-loc" className="mb-1.5 block text-xs font-semibold text-ink">
                Điểm kinh doanh
              </label>
              <select
                id="sale-loc"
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

          {entryTab === 'single' ? (
            <form onSubmit={handleSaveSingle} className="mt-3 space-y-3.5">
              <div>
                <label htmlFor="sale-desc" className="mb-1.5 block text-xs font-semibold text-ink">
                  Diễn giải
                </label>
                <input
                  id="sale-desc"
                  type="text"
                  value={desc}
                  onChange={(e) => {
                    setDesc(e.target.value);
                    if (selectedItem && e.target.value === '') setSelectedItem(null);
                  }}
                  placeholder="Ví dụ: Bán cà phê, bánh mì buổi sáng"
                  className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-baseline justify-between">
                  <label htmlFor="sale-amount" className="text-xs font-semibold text-ink">
                    Số tiền (VNĐ)
                  </label>
                  {Number(amount) > 0 && (
                    <span className="font-mono text-xs font-semibold text-forest-800 tabular-nums">
                      {formatVND(Number(amount))}
                    </span>
                  )}
                </div>
                <input
                  ref={amountInputRef}
                  id="sale-amount"
                  type="number"
                  min="0"
                  step="1000"
                  inputMode="numeric"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0"
                  className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-base font-semibold text-ink tabular-nums"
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
                        className={`min-h-[42px] whitespace-nowrap rounded-lg border px-2 py-2 text-xs font-semibold transition-colors sm:text-sm ${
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

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="sale-ref" className="mb-1.5 block text-xs font-semibold text-ink">
                    Mã chứng từ / HĐĐT
                  </label>
                  <input
                    id="sale-ref"
                    type="text"
                    value={refCode}
                    onChange={(e) => setRefCode(e.target.value)}
                    placeholder="Không bắt buộc"
                    className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
                  />
                </div>
                <div>
                  <label htmlFor="sale-note" className="mb-1.5 block text-xs font-semibold text-ink">
                    Ghi chú
                  </label>
                  <input
                    id="sale-note"
                    type="text"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ghi chú ca bán, đối chiếu..."
                    className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  type="submit"
                  className="min-h-[44px] whitespace-nowrap rounded-lg bg-gold-500 px-6 py-2.5 text-sm font-bold text-forest-950 transition-colors hover:bg-gold-400"
                >
                  Lưu doanh thu
                </button>
                <button
                  type="button"
                  onClick={resetSingleForm}
                  className="min-h-[44px] whitespace-nowrap rounded-lg border border-line bg-surface px-4 py-2.5 text-sm font-semibold text-ink hover:bg-canvas"
                >
                  Làm mới
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSaveShift} className="mt-3 space-y-3.5">
              <p className="text-xs text-muted">
                Mỗi phương thức có số tiền lớn hơn 0 sẽ được ghi thành một dòng riêng để dễ đối chiếu.
              </p>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="shift-cash" className="mb-1.5 block text-xs font-semibold text-ink">
                    Tiền mặt (VNĐ)
                  </label>
                  <input
                    id="shift-cash"
                    type="number"
                    min="0"
                    step="1000"
                    inputMode="numeric"
                    value={shiftCash}
                    onChange={(e) => setShiftCash(e.target.value)}
                    placeholder="0"
                    className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm text-ink tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="shift-bank" className="mb-1.5 block text-xs font-semibold text-ink">
                    Chuyển khoản/QR (VNĐ)
                  </label>
                  <input
                    id="shift-bank"
                    type="number"
                    min="0"
                    step="1000"
                    inputMode="numeric"
                    value={shiftBank}
                    onChange={(e) => setShiftBank(e.target.value)}
                    placeholder="0"
                    className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm text-ink tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="shift-wallet" className="mb-1.5 block text-xs font-semibold text-ink">
                    Ví/App (VNĐ)
                  </label>
                  <input
                    id="shift-wallet"
                    type="number"
                    min="0"
                    step="1000"
                    inputMode="numeric"
                    value={shiftWallet}
                    onChange={(e) => setShiftWallet(e.target.value)}
                    placeholder="0"
                    className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm text-ink tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="shift-name" className="mb-1.5 block text-xs font-semibold text-ink">
                    Mã ca / ghi chú ca
                  </label>
                  <input
                    id="shift-name"
                    type="text"
                    value={shiftName}
                    onChange={(e) => setShiftName(e.target.value)}
                    placeholder="Ví dụ: Ca sáng 21/12"
                    className="min-h-[44px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg bg-forest-50 px-4 py-3">
                <span className="text-xs font-semibold text-forest-900">
                  Tổng doanh thu ca
                </span>
                <span className="font-mono text-base font-bold text-forest-900 tabular-nums">
                  {formatVND(shiftTotal)}
                </span>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  className="min-h-[44px] whitespace-nowrap rounded-lg bg-gold-500 px-6 py-2.5 text-sm font-bold text-forest-950 transition-colors hover:bg-gold-400"
                >
                  Ghi tổng hợp ca
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Filterable Transactions Table */}
      <section className="rounded-xl border border-line bg-surface">
        <div className="border-b border-line p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-ink">Danh sách giao dịch</h2>
              <p className="mt-0.5 text-xs text-muted tabular-nums">
                {filteredSales.filter((s) => !s.voided).length} giao dịch hợp lệ · Tổng{' '}
                <strong className="font-mono text-ink">
                  {formatVND(filteredActiveSum)}
                </strong>
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-muted select-none">
              <input
                type="checkbox"
                checked={showVoided}
                onChange={(e) => setShowVoided(e.target.checked)}
                className="h-4 w-4 rounded border-line accent-forest-900"
              />
              Hiện giao dịch đã hủy
            </label>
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
                placeholder="Tìm diễn giải, mã chứng từ..."
                aria-label="Tìm giao dịch"
                className="min-h-[40px] w-full rounded-lg border border-line bg-white py-2 pr-3 pl-9 text-sm text-ink"
              />
            </div>
            <input
              type="date"
              value={filterFrom}
              onChange={(e) => setFilterFrom(e.target.value)}
              aria-label="Từ ngày"
              className="min-h-[40px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            />
            <input
              type="date"
              value={filterTo}
              onChange={(e) => setFilterTo(e.target.value)}
              aria-label="Đến ngày"
              className="min-h-[40px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            />
            <select
              value={filterPayment}
              onChange={(e) => setFilterPayment(e.target.value)}
              aria-label="Lọc phương thức thanh toán"
              className="min-h-[40px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            >
              <option value="">Tất cả thanh toán</option>
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-line bg-forest-50 text-left text-xs font-semibold text-forest-900">
                <th className="whitespace-nowrap px-5 py-3">Ngày</th>
                <th className="px-5 py-3">Diễn giải</th>
                <th className="whitespace-nowrap px-5 py-3">Thanh toán</th>
                <th className="whitespace-nowrap px-5 py-3 text-right">Số tiền</th>
                <th className="whitespace-nowrap px-5 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filteredSales.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-muted">
                    Chưa có giao dịch phù hợp bộ lọc.
                  </td>
                </tr>
              ) : (
                filteredSales.map((s) => (
                  <tr
                    key={s.id}
                    className={`transition-colors ${
                      s.voided ? 'bg-red-50/35 text-muted' : 'hover:bg-canvas/60'
                    }`}
                  >
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-muted tabular-nums">
                      {formatDateVN(s.date)}
                    </td>
                    <td className="px-5 py-3">
                      <div className={`font-medium ${s.voided ? 'line-through' : 'text-ink'}`}>
                        {s.desc}
                      </div>
                      <div className="mt-0.5 text-xs text-muted">
                        {locMap.get(s.location) ?? s.location}
                        {s.ref ? ` · ${s.ref}` : ''}
                        {s.note ? ` · ${s.note}` : ''}
                      </div>
                      {s.voided && (
                        <div className="mt-1 text-xs font-medium text-red-700">
                          Đã hủy: {s.voidReason || 'Không ghi lý do'}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">
                      {s.payment}
                    </td>
                    <td
                      className={`whitespace-nowrap px-5 py-3 text-right font-mono font-semibold tabular-nums ${
                        s.voided ? 'text-muted line-through' : 'text-ink'
                      }`}
                    >
                      {formatVND(s.amount)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      {s.voided ? (
                        <span className="text-xs font-medium text-red-700">Đã hủy</span>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onEditSale(s)}
                            className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-md border border-line bg-white px-2.5 py-1 text-xs font-semibold text-forest-900 hover:bg-forest-50"
                          >
                            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                            Sửa
                          </button>
                          <button
                            type="button"
                            onClick={() => onVoidSale(s)}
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
