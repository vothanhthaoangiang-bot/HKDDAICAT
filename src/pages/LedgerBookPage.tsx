import { useMemo, useState } from 'react';
import { Printer, FileSpreadsheet } from 'lucide-react';
import {
  PAYMENT_METHODS,
  type BookPeriodKind,
  type LedgerDatabase,
} from '../types/ledger';
import {
  formatDateVN,
  formatNumber,
  getLocalDateString,
  getPeriodRange,
} from '../lib/format';
import { exportLedgerXLSX } from '../lib/export';

interface LedgerBookPageProps {
  db: LedgerDatabase;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

export function LedgerBookPage({ db, onNotify }: LedgerBookPageProps) {
  const [locationId, setLocationId] = useState(db.locations[0]?.id ?? 'loc-main');
  const [periodKind, setPeriodKind] = useState<BookPeriodKind>('year');
  const [customFrom, setCustomFrom] = useState(`${new Date().getFullYear()}-01-01`);
  const [customTo, setCustomTo] = useState(getLocalDateString());
  const [paymentFilter, setPaymentFilter] = useState('');

  const safeLocationId = db.locations.some((l) => l.id === locationId)
    ? locationId
    : db.locations[0]?.id ?? 'loc-main';

  const currentLocation = db.locations.find((l) => l.id === safeLocationId);
  const range = useMemo(
    () => getPeriodRange(periodKind, customFrom, customTo),
    [periodKind, customFrom, customTo]
  );

  const ledgerRows = useMemo(() => {
    return db.sales
      .filter((s) => {
        if (s.voided) return false;
        if (s.location !== safeLocationId) return false;
        if (s.date < range.from || s.date > range.to) return false;
        if (paymentFilter && s.payment !== paymentFilter) return false;
        return true;
      })
      .sort(
        (a, b) =>
          a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)
      );
  }, [db.sales, safeLocationId, range, paymentFilter]);

  const totalAmount = useMemo(
    () => ledgerRows.reduce((acc, s) => acc + s.amount, 0),
    [ledgerRows]
  );

  const handleExportXLSX = () => {
    try {
      exportLedgerXLSX(db, ledgerRows, {
        locationLabel: currentLocation?.name ?? '',
        periodLabel: range.label,
      });
      onNotify('success', 'Đã xuất tệp Excel sổ S1a-HKD.');
    } catch {
      onNotify('error', 'Không thể xuất tệp Excel. Vui lòng thử lại.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="no-print">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Sổ doanh thu bán hàng hóa, dịch vụ
        </h1>
        <p className="text-sm text-muted">
          Mẫu số S1a-HKD · Kèm theo Thông tư 152/2025/TT-BTC
        </p>
      </div>

      {/* Controls Bar */}
      <section className="no-print rounded-xl border border-line bg-surface p-5">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="book-loc" className="mb-1.5 block text-xs font-semibold text-ink">
              Điểm kinh doanh
            </label>
            <select
              id="book-loc"
              value={safeLocationId}
              onChange={(e) => setLocationId(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            >
              {db.locations.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="book-period" className="mb-1.5 block text-xs font-semibold text-ink">
              Kỳ xem sổ
            </label>
            <select
              id="book-period"
              value={periodKind}
              onChange={(e) => setPeriodKind(e.target.value as BookPeriodKind)}
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            >
              <option value="year">Cả năm {new Date().getFullYear()}</option>
              <option value="quarter">Quý hiện tại</option>
              <option value="month">Tháng hiện tại</option>
              <option value="custom">Tùy chọn khoảng ngày</option>
            </select>
          </div>
          <div>
            <label htmlFor="book-payment" className="mb-1.5 block text-xs font-semibold text-ink">
              Phương thức thanh toán (lọc nội bộ)
            </label>
            <select
              id="book-payment"
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            >
              <option value="">Tất cả</option>
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>
        </div>

        {periodKind === 'custom' && (
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="book-from" className="mb-1.5 block text-xs font-semibold text-ink">
                Từ ngày
              </label>
              <input
                id="book-from"
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="book-to" className="mb-1.5 block text-xs font-semibold text-ink">
                Đến ngày
              </label>
              <input
                id="book-to"
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              />
            </div>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg bg-forest-900 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            In / Lưu PDF
          </button>
          <button
            type="button"
            onClick={handleExportXLSX}
            className="inline-flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-forest-900 hover:bg-forest-50"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Xuất Excel (.xlsx)
          </button>
        </div>
      </section>

      {/* Official S1a-HKD Printable Sheet */}
      <article className="print-sheet mx-auto rounded-xl border border-line bg-white p-6 text-ink sm:p-10">
        {/* Form Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row">
          <div className="space-y-1 text-sm leading-relaxed">
            <div>
              <strong className="font-bold">HỘ, CÁ NHÂN KINH DOANH:</strong>{' '}
              {db.profile.name || '................................'}
            </div>
            <div>
              <strong className="font-semibold">Địa chỉ:</strong>{' '}
              {db.profile.address || '................................'}
            </div>
            <div>
              <strong className="font-semibold">Mã số thuế:</strong>{' '}
              <span className="font-mono">
                {db.profile.tax || '........................'}
              </span>
            </div>
          </div>

          <div className="text-left text-sm leading-relaxed sm:text-right">
            <div className="font-bold">Mẫu số S1a-HKD</div>
            <div className="text-xs italic text-muted">
              (Kèm theo Thông tư 152/2025/TT-BTC
              <br className="hidden sm:inline" /> ngày .../.../2025 của Bộ Tài chính)
            </div>
          </div>
        </div>

        {/* Title */}
        <div className="mt-7 text-center">
          <h2 className="text-lg font-bold tracking-tight text-ink sm:text-xl">
            SỔ DOANH THU BÁN HÀNG HÓA, DỊCH VỤ
          </h2>
          <div className="mt-2 space-y-0.5 text-sm text-ink">
            <div>
              Địa điểm kinh doanh:{' '}
              <strong>{currentLocation?.name || '........................'}</strong>
              {currentLocation?.address ? ` – ${currentLocation.address}` : ''}
            </div>
            <div>
              Kỳ kê khai: <strong>{range.label}</strong>
              {paymentFilter ? ` (Lọc thanh toán: ${paymentFilter})` : ''}
            </div>
            <div className="pt-1 text-xs italic text-muted">Đơn vị tính: VNĐ</div>
          </div>
        </div>

        {/* Official 3-Column Table */}
        <div className="mt-5 overflow-x-auto">
          <table className="print-table w-full border-collapse border border-ink/40 text-sm">
            <thead>
              <tr className="bg-forest-50 text-ink">
                <th className="w-[22%] border border-ink/30 px-3 py-2.5 text-center font-semibold">
                  Ngày tháng (A)
                </th>
                <th className="border border-ink/30 px-3 py-2.5 text-center font-semibold">
                  Diễn giải (B)
                </th>
                <th className="w-[26%] border border-ink/30 px-3 py-2.5 text-center font-semibold">
                  Số tiền (1)
                </th>
              </tr>
            </thead>
            <tbody>
              {ledgerRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={3}
                    className="border border-ink/30 px-4 py-8 text-center text-sm italic text-muted"
                  >
                    Chưa có giao dịch hợp lệ trong kỳ đã chọn.
                  </td>
                </tr>
              ) : (
                ledgerRows.map((row) => (
                  <tr key={row.id}>
                    <td className="whitespace-nowrap border border-ink/30 px-3 py-2 text-center font-mono text-xs tabular-nums">
                      {formatDateVN(row.date)}
                    </td>
                    <td className="border border-ink/30 px-3 py-2">{row.desc}</td>
                    <td className="whitespace-nowrap border border-ink/30 px-3 py-2 text-right font-mono tabular-nums">
                      {formatNumber(row.amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            <tfoot>
              <tr className="bg-forest-50/70 font-bold">
                <td
                  colSpan={2}
                  className="border border-ink/30 px-3 py-2.5 text-right uppercase"
                >
                  Tổng cộng
                </td>
                <td className="whitespace-nowrap border border-ink/30 px-3 py-2.5 text-right font-mono tabular-nums">
                  {formatNumber(totalAmount)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* Signature Block */}
        <div className="mt-10 flex justify-end">
          <div className="min-w-[260px] text-center text-sm leading-relaxed">
            <div className="italic text-muted">
              Ngày ...... tháng ...... năm ........
            </div>
            <div className="mt-1 font-bold uppercase">
              Người đại diện hộ kinh doanh
            </div>
            <div className="text-xs italic text-muted">
              (Ký, ghi rõ họ tên, đóng dấu nếu có)
            </div>
            <div className="h-16" />
            <div className="font-bold">
              {db.profile.owner || '................................'}
            </div>
          </div>
        </div>

        <p className="mt-8 border-t border-line pt-4 text-xs leading-relaxed text-muted">
          Ghi chú quản trị nội bộ: dữ liệu phương thức thanh toán được lưu để đối chiếu; cột tiền của mẫu S1a phản ánh doanh thu, không tách cột theo phương thức thanh toán. Lưu trữ hồ sơ tối thiểu theo quy định pháp luật áp dụng.
        </p>
      </article>
    </div>
  );
}
