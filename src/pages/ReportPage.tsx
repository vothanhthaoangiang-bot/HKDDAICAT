import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import {
  FileSpreadsheet,
  FileText,
  Download,
  Upload,
  History,
} from 'lucide-react';
import type { LedgerDatabase, PaymentMethod } from '../types/ledger';
import {
  formatDateTimeVN,
  formatDateVN,
  formatVND,
  getLocalDateString,
  getPeriodRange,
} from '../lib/format';
import {
  exportBackupJSON,
  exportLedgerXLSX,
  exportSalesCSV,
} from '../lib/export';
import { parseBackupJSON } from '../lib/storage';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface ReportPageProps {
  db: LedgerDatabase;
  onRestoreDatabase: (nextDb: LedgerDatabase) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function ReportPage({
  db,
  onRestoreDatabase,
  onNotify,
}: ReportPageProps) {
  const [fromDate, setFromDate] = useState(`${new Date().getFullYear()}-01-01`);
  const [toDate, setToDate] = useState(getLocalDateString());
  const [locationFilter, setLocationFilter] = useState('');
  const [activeTab, setActiveTab] = useState<'summary' | 'audit'>('summary');
  const [pendingRestore, setPendingRestore] = useState<LedgerDatabase | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const applyPreset = (preset: 'today' | 'month' | 'quarter' | 'year') => {
    if (preset === 'today') {
      const today = getLocalDateString();
      setFromDate(today);
      setToDate(today);
      return;
    }
    const r = getPeriodRange(preset);
    setFromDate(r.from);
    setToDate(r.to);
  };

  const filteredSales = useMemo(() => {
    return db.sales.filter((s) => {
      if (s.voided) return false;
      if (fromDate && s.date < fromDate) return false;
      if (toDate && s.date > toDate) return false;
      if (locationFilter && s.location !== locationFilter) return false;
      return true;
    });
  }, [db.sales, fromDate, toDate, locationFilter]);

  const filteredExpenses = useMemo(() => {
    return db.expenses.filter((x) => {
      if (x.voided) return false;
      if (fromDate && x.invoiceDate < fromDate) return false;
      if (toDate && x.invoiceDate > toDate) return false;
      if (locationFilter && x.location !== locationFilter) return false;
      return true;
    });
  }, [db.expenses, fromDate, toDate, locationFilter]);

  const totalExpenses = useMemo(
    () => filteredExpenses.reduce((acc, x) => acc + x.amount, 0),
    [filteredExpenses]
  );

  const dailySummary = useMemo(() => {
    const map = new Map<string, Record<PaymentMethod, number>>();
    let totalCash = 0;
    let totalBank = 0;
    let totalWallet = 0;

    for (const s of filteredSales) {
      const bucket = map.get(s.date) ?? {
        'Tiền mặt': 0,
        'Chuyển khoản/QR': 0,
        'Ví/App': 0,
      };
      bucket[s.payment] += s.amount;
      map.set(s.date, bucket);

      if (s.payment === 'Tiền mặt') totalCash += s.amount;
      else if (s.payment === 'Chuyển khoản/QR') totalBank += s.amount;
      else totalWallet += s.amount;
    }

    const rows = [...map.entries()]
      .sort(([a], [b]) => b.localeCompare(a))
      .map(([date, payments]) => ({
        date,
        cash: payments['Tiền mặt'],
        bank: payments['Chuyển khoản/QR'],
        wallet: payments['Ví/App'],
        total: payments['Tiền mặt'] + payments['Chuyển khoản/QR'] + payments['Ví/App'],
      }));

    return {
      rows,
      totalCash,
      totalBank,
      totalWallet,
      grandTotal: totalCash + totalBank + totalWallet,
    };
  }, [filteredSales]);

  const sortedAudit = useMemo(() => [...db.audit].reverse(), [db.audit]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = parseBackupJSON(String(reader.result ?? ''));
        setPendingRestore(parsed);
      } catch {
        onNotify(
          'error',
          'Tệp không hợp lệ hoặc không đúng định dạng sao lưu của ứng dụng.'
        );
      } finally {
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };
    reader.readAsText(file);
  };

  const handleConfirmRestore = () => {
    if (!pendingRestore) return;
    onRestoreDatabase(pendingRestore);
    setPendingRestore(null);
  };

  const locationLabel = locationFilter
    ? db.locations.find((l) => l.id === locationFilter)?.name ?? locationFilter
    : 'Tất cả điểm bán';

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Báo cáo & Sao lưu
        </h1>
        <p className="text-sm text-muted">
          Tổng hợp doanh thu theo ngày và phương thức thanh toán, xuất tệp lưu trữ và tra cứu nhật ký điều chỉnh.
        </p>
      </div>

      {/* Tab Selector */}
      <div className="flex w-fit items-center gap-1 rounded-lg bg-line/50 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('summary')}
          className={`whitespace-nowrap rounded-md px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
            activeTab === 'summary'
              ? 'bg-white text-forest-900 shadow-sm'
              : 'text-muted hover:text-ink'
          }`}
        >
          Tổng hợp doanh thu
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-4 py-2 text-xs font-semibold transition-colors sm:text-sm ${
            activeTab === 'audit'
              ? 'bg-white text-forest-900 shadow-sm'
              : 'text-muted hover:text-ink'
          }`}
        >
          <History className="h-3.5 w-3.5" aria-hidden="true" />
          Nhật ký điều chỉnh ({db.audit.length})
        </button>
      </div>

      {activeTab === 'summary' ? (
        <>
          <section className="rounded-xl border border-line bg-surface p-5">
            <div className="flex flex-wrap items-center gap-2 pb-4">
              <span className="text-xs font-semibold text-muted">Chọn nhanh:</span>
              <button
                type="button"
                onClick={() => applyPreset('today')}
                className="min-h-[34px] whitespace-nowrap rounded-md border border-line bg-canvas/60 px-3 py-1 text-xs font-semibold text-ink hover:bg-forest-50"
              >
                Hôm nay
              </button>
              <button
                type="button"
                onClick={() => applyPreset('month')}
                className="min-h-[34px] whitespace-nowrap rounded-md border border-line bg-canvas/60 px-3 py-1 text-xs font-semibold text-ink hover:bg-forest-50"
              >
                Tháng này
              </button>
              <button
                type="button"
                onClick={() => applyPreset('quarter')}
                className="min-h-[34px] whitespace-nowrap rounded-md border border-line bg-canvas/60 px-3 py-1 text-xs font-semibold text-ink hover:bg-forest-50"
              >
                Quý này
              </button>
              <button
                type="button"
                onClick={() => applyPreset('year')}
                className="min-h-[34px] whitespace-nowrap rounded-md border border-line bg-canvas/60 px-3 py-1 text-xs font-semibold text-ink hover:bg-forest-50"
              >
                Cả năm
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="rep-from" className="mb-1.5 block text-xs font-semibold text-ink">
                  Từ ngày
                </label>
                <input
                  id="rep-from"
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="rep-to" className="mb-1.5 block text-xs font-semibold text-ink">
                  Đến ngày
                </label>
                <input
                  id="rep-to"
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
                />
              </div>
              <div>
                <label htmlFor="rep-loc" className="mb-1.5 block text-xs font-semibold text-ink">
                  Điểm kinh doanh
                </label>
                <select
                  id="rep-loc"
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                  className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
                >
                  <option value="">Tất cả điểm bán</option>
                  {db.locations.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
              <button
                type="button"
                onClick={() => {
                  exportSalesCSV(db, filteredSales, `${fromDate}_${toDate}`);
                  onNotify('success', 'Đã xuất tệp CSV doanh thu.');
                }}
                className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-ink hover:bg-canvas"
              >
                <FileText className="h-4 w-4" aria-hidden="true" />
                Xuất CSV
              </button>
              <button
                type="button"
                onClick={() => {
                  exportLedgerXLSX(
                    db,
                    filteredSales,
                    {
                      locationLabel,
                      periodLabel: `${formatDateVN(fromDate)} – ${formatDateVN(toDate)}`,
                    },
                    filteredExpenses
                  );
                  onNotify('success', 'Đã xuất tệp Excel (.xlsx) gồm 3 sheet.');
                }}
                className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg bg-forest-900 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800"
              >
                <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
                Xuất Excel (.xlsx)
              </button>
            </div>
          </section>

          {/* Summary Strip */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="text-xs text-muted">Tổng doanh thu</div>
              <div className="mt-1 font-mono text-lg font-bold text-forest-900 tabular-nums">
                {formatVND(dailySummary.grandTotal)}
              </div>
              <div className="mt-0.5 text-xs text-muted">
                {filteredSales.length} dòng hợp lệ
              </div>
            </div>
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="text-xs text-muted">Chi phí mua vào</div>
              <div className="mt-1 font-mono text-lg font-bold text-ink tabular-nums">
                {formatVND(totalExpenses)}
              </div>
              <div className="mt-0.5 text-xs text-muted">
                {filteredExpenses.length} hóa đơn/khoản chi
              </div>
            </div>
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="text-xs text-muted">Chênh lệch (Thu − Chi)</div>
              <div
                className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                  dailySummary.grandTotal - totalExpenses >= 0
                    ? 'text-emerald-700'
                    : 'text-red-700'
                }`}
              >
                {formatVND(dailySummary.grandTotal - totalExpenses)}
              </div>
            </div>
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="text-xs text-muted">Tiền mặt</div>
              <div className="mt-1 font-mono text-lg font-bold text-ink tabular-nums">
                {formatVND(dailySummary.totalCash)}
              </div>
            </div>
            <div className="rounded-xl border border-line bg-surface p-4">
              <div className="text-xs text-muted">CK/QR + Ví/App</div>
              <div className="mt-1 font-mono text-lg font-bold text-ink tabular-nums">
                {formatVND(dailySummary.totalBank + dailySummary.totalWallet)}
              </div>
            </div>
          </div>

          {/* Daily Breakdown Table */}
          <section className="overflow-hidden rounded-xl border border-line bg-surface">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-base font-bold text-ink">Chi tiết theo ngày</h2>
              <p className="text-xs text-muted">
                Từ {formatDateVN(fromDate)} đến {formatDateVN(toDate)} · {locationLabel}
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line bg-forest-50 text-xs font-semibold text-forest-900">
                    <th className="whitespace-nowrap px-5 py-3 text-left">Ngày</th>
                    <th className="whitespace-nowrap px-5 py-3 text-right">Tiền mặt</th>
                    <th className="whitespace-nowrap px-5 py-3 text-right">Chuyển khoản/QR</th>
                    <th className="whitespace-nowrap px-5 py-3 text-right">Ví/App</th>
                    <th className="whitespace-nowrap px-5 py-3 text-right">Tổng</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {dailySummary.rows.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-sm text-muted">
                        Không có dữ liệu trong khoảng thời gian đã chọn.
                      </td>
                    </tr>
                  ) : (
                    dailySummary.rows.map((r) => (
                      <tr key={r.date} className="hover:bg-canvas/60">
                        <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-ink tabular-nums">
                          {formatDateVN(r.date)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-muted tabular-nums">
                          {formatVND(r.cash)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-muted tabular-nums">
                          {formatVND(r.bank)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-muted tabular-nums">
                          {formatVND(r.wallet)}
                        </td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-mono font-bold text-ink tabular-nums">
                          {formatVND(r.total)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                {dailySummary.rows.length > 0 && (
                  <tfoot>
                    <tr className="border-t-2 border-line bg-forest-50/70 font-bold">
                      <td className="px-5 py-3 text-left text-xs uppercase text-forest-900">
                        Tổng cộng
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-mono tabular-nums">
                        {formatVND(dailySummary.totalCash)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-mono tabular-nums">
                        {formatVND(dailySummary.totalBank)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-mono tabular-nums">
                        {formatVND(dailySummary.totalWallet)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-mono text-forest-900 tabular-nums">
                        {formatVND(dailySummary.grandTotal)}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>

          {/* Backup & Restore */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <section className="rounded-xl border border-line bg-surface p-5">
              <h2 className="text-base font-bold text-ink">Sao lưu dữ liệu (JSON)</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Tải tệp JSON chứa toàn bộ hồ sơ, địa điểm, danh mục món, giao dịch và nhật ký điều chỉnh. Tương thích trực tiếp với bản sao lưu từ mẫu HTML ban đầu.
              </p>
              <button
                type="button"
                onClick={() => {
                  exportBackupJSON(db);
                  onNotify('success', 'Đã tải xuống bản sao lưu JSON.');
                }}
                className="mt-4 inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg bg-forest-900 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Tải bản sao lưu JSON
              </button>
            </section>

            <section className="rounded-xl border border-line bg-surface p-5">
              <h2 className="text-base font-bold text-ink">Khôi phục dữ liệu</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted">
                Khôi phục từ tệp JSON sẽ thay thế toàn bộ dữ liệu hiện có trên trình duyệt này. Nên sao lưu trước khi thực hiện.
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileChange}
                  className="hidden"
                  id="restore-json-input"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-100"
                >
                  <Upload className="h-4 w-4" aria-hidden="true" />
                  Chọn tệp JSON để khôi phục
                </button>
              </div>
            </section>
          </div>
        </>
      ) : (
        <section className="overflow-hidden rounded-xl border border-line bg-surface">
          <div className="border-b border-line px-5 py-4">
            <h2 className="text-base font-bold text-ink">Nhật ký thao tác & điều chỉnh</h2>
            <p className="text-xs text-muted">
              Mọi thao tác tạo mới, sửa đổi hoặc hủy giao dịch đều được ghi lại cùng thời điểm và lý do.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-forest-50 text-left text-xs font-semibold text-forest-900">
                  <th className="whitespace-nowrap px-5 py-3">Thời điểm</th>
                  <th className="whitespace-nowrap px-5 py-3">Thao tác</th>
                  <th className="px-5 py-3">Chi tiết / Mã giao dịch</th>
                  <th className="px-5 py-3">Lý do</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sortedAudit.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-5 py-10 text-center text-sm text-muted">
                      Chưa có nhật ký nào được ghi nhận.
                    </td>
                  </tr>
                ) : (
                  sortedAudit.map((entry, idx) => (
                    <tr key={`${entry.at}-${idx}`} className="hover:bg-canvas/60">
                      <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-muted tabular-nums">
                        {formatDateTimeVN(entry.at)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-xs font-semibold text-ink">
                        {entry.action}
                      </td>
                      <td className="max-w-sm truncate px-5 py-3 font-mono text-xs text-muted" title={entry.tx}>
                        {entry.tx || '—'}
                      </td>
                      <td className="px-5 py-3 text-xs text-ink">
                        {entry.reason || '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <section className="rounded-xl border border-line bg-surface p-5 text-xs leading-relaxed text-muted">
        <strong className="font-semibold text-ink">Thông tin lưu trữ:</strong> Ứng dụng đang lưu dữ liệu trực tiếp trên trình duyệt/thiết bị này (<code className="font-mono">localStorage</code>). Nên tải bản sao lưu JSON định kỳ và cất giữ ở nơi an toàn. Không xóa dữ liệu trình duyệt khi chưa sao lưu.
      </section>

      <ConfirmDialog
        open={Boolean(pendingRestore)}
        title="Xác nhận khôi phục dữ liệu"
        description={
          pendingRestore
            ? `Bản sao lưu chứa ${pendingRestore.sales.length} giao dịch và ${pendingRestore.locations.length} điểm bán. Khôi phục sẽ thay thế toàn bộ dữ liệu hiện tại trên thiết bị này.`
            : ''
        }
        confirmLabel="Khôi phục ngay"
        destructive
        onConfirm={handleConfirmRestore}
        onCancel={() => setPendingRestore(null)}
      />
    </div>
  );
}
