import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { AlertTriangle, CheckCircle2, ArrowRight, Database } from 'lucide-react';
import {
  PAYMENT_METHODS,
  type LedgerDatabase,
  type PageId,
  type PaymentMethod,
} from '../types/ledger';
import {
  formatCompactVND,
  formatDateShortVN,
  formatDateVN,
  formatVND,
  getLocalDateString,
  getOffsetDateString,
} from '../lib/format';

interface DashboardPageProps {
  db: LedgerDatabase;
  onNavigate: (page: PageId) => void;
  onLoadSampleData: () => void;
}

const PAYMENT_COLORS: Record<PaymentMethod, string> = {
  'Tiền mặt': '#123b35',
  'Chuyển khoản/QR': '#1d6255',
  'Ví/App': '#c89a3c',
};

export function DashboardPage({
  db,
  onNavigate,
  onLoadSampleData,
}: DashboardPageProps) {
  const [chartMode, setChartMode] = useState<'7d' | '12m'>('7d');
  const today = getLocalDateString();
  const currentMonth = today.slice(0, 7);
  const currentYear = today.slice(0, 4);

  const activeSales = useMemo(() => db.sales.filter((s) => !s.voided), [db.sales]);
  const activeExpenses = useMemo(
    () => db.expenses.filter((e) => !e.voided),
    [db.expenses]
  );

  const metrics = useMemo(() => {
    let todayTotal = 0;
    let monthTotal = 0;
    let yearTotal = 0;
    let monthExpense = 0;
    let yearExpense = 0;
    const todayByPayment: Record<PaymentMethod, number> = {
      'Tiền mặt': 0,
      'Chuyển khoản/QR': 0,
      'Ví/App': 0,
    };

    for (const s of activeSales) {
      if (s.date === today) {
        todayTotal += s.amount;
        todayByPayment[s.payment] += s.amount;
      }
      if (s.date.startsWith(currentMonth)) monthTotal += s.amount;
      if (s.date.startsWith(currentYear)) yearTotal += s.amount;
    }

    for (const e of activeExpenses) {
      if (e.invoiceDate.startsWith(currentMonth)) monthExpense += e.amount;
      if (e.invoiceDate.startsWith(currentYear)) yearExpense += e.amount;
    }

    return {
      todayTotal,
      monthTotal,
      yearTotal,
      monthExpense,
      yearExpense,
      monthNet: monthTotal - monthExpense,
      count: activeSales.length,
      expenseCount: activeExpenses.length,
      todayByPayment,
    };
  }, [activeSales, activeExpenses, today, currentMonth, currentYear]);

  const chartData = useMemo(() => {
    if (chartMode === '7d') {
      const buckets: Array<{
        key: string;
        label: string;
        'Tiền mặt': number;
        'Chuyển khoản/QR': number;
        'Ví/App': number;
      }> = [];
      for (let i = -6; i <= 0; i++) {
        const d = getOffsetDateString(i);
        buckets.push({
          key: d,
          label: formatDateShortVN(d),
          'Tiền mặt': 0,
          'Chuyển khoản/QR': 0,
          'Ví/App': 0,
        });
      }
      const map = new Map(buckets.map((b) => [b.key, b]));
      for (const s of activeSales) {
        const b = map.get(s.date);
        if (b) b[s.payment] += s.amount;
      }
      return buckets;
    }

    const months: Array<{
      key: string;
      label: string;
      'Tiền mặt': number;
      'Chuyển khoản/QR': number;
      'Ví/App': number;
    }> = [];
    for (let m = 1; m <= 12; m++) {
      const key = `${currentYear}-${String(m).padStart(2, '0')}`;
      months.push({
        key,
        label: `T${m}`,
        'Tiền mặt': 0,
        'Chuyển khoản/QR': 0,
        'Ví/App': 0,
      });
    }
    const map = new Map(months.map((b) => [b.key, b]));
    for (const s of activeSales) {
      const b = map.get(s.date.slice(0, 7));
      if (b) b[s.payment] += s.amount;
    }
    return months;
  }, [activeSales, chartMode, currentYear]);

  const recentSales = useMemo(
    () =>
      [...activeSales]
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        .slice(0, 8),
    [activeSales]
  );

  const threshold = db.profile.threshold || 1_000_000_000;
  const ratio = metrics.yearTotal / threshold;
  const pct = Math.min(ratio * 100, 100);
  const displayPct = (ratio * 100).toFixed(1);

  const alertTone =
    ratio >= 1
      ? {
          wrap: 'border-red-200 bg-red-50 text-red-900',
          bar: 'bg-red-700',
          icon: <AlertTriangle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />,
          title: 'Đã vượt ngưỡng cảnh báo doanh thu năm',
          desc: `Lũy kế ${formatVND(metrics.yearTotal)} / ${formatVND(threshold)} (${displayPct}%). Cần rà soát nghĩa vụ thuế, hóa đơn và mẫu sổ áp dụng.`,
        }
      : ratio >= 0.8
        ? {
            wrap: 'border-amber-200 bg-amber-50 text-amber-950',
            bar: 'bg-amber-600',
            icon: <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />,
            title: 'Doanh thu năm đang tiệm cận ngưỡng cảnh báo',
            desc: `Đã đạt ${displayPct}% ngưỡng ${formatVND(threshold)}. Còn ${formatVND(threshold - metrics.yearTotal)} trước khi chạm ngưỡng.`,
          }
        : {
            wrap: 'border-emerald-200 bg-emerald-50/70 text-forest-950',
            bar: 'bg-forest-700',
            icon: <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />,
            title: `Doanh thu năm đạt ${displayPct}% ngưỡng cảnh báo`,
            desc: `Lũy kế ${formatVND(metrics.yearTotal)} trên ngưỡng ${formatVND(threshold)}.`,
          };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Tổng quan doanh thu
        </h1>
        <p className="text-sm text-muted">
          Theo dõi số liệu bán hàng hợp lệ theo ngày, tháng và lũy kế năm {currentYear}.
        </p>
      </div>

      {/* Threshold Status Banner */}
      <div className={`rounded-xl border px-4 py-3.5 ${alertTone.wrap}`}>
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-2.5">
            <div className="mt-0.5">{alertTone.icon}</div>
            <div>
              <div className="text-sm font-semibold">{alertTone.title}</div>
              <p className="mt-0.5 text-xs opacity-90">{alertTone.desc}</p>
            </div>
          </div>
          <span className="font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
            {displayPct}%
          </span>
        </div>
        <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-black/10">
          <div
            className={`h-full rounded-full transition-all duration-300 ${alertTone.bar}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* 4-Column KPI Row */}
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" aria-label="Chỉ số doanh thu">
        <div className="rounded-xl border border-line bg-surface p-4 lg:p-5">
          <div className="text-xs font-medium text-muted">Doanh thu hôm nay</div>
          <div className="mt-2 font-mono text-lg font-bold text-forest-900 tabular-nums lg:text-2xl">
            {formatVND(metrics.todayTotal)}
          </div>
          <div className="mt-1 text-xs text-muted">{formatDateVN(today)}</div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4 lg:p-5">
          <div className="text-xs font-medium text-muted">Doanh thu tháng này</div>
          <div className="mt-2 font-mono text-lg font-bold text-forest-900 tabular-nums lg:text-2xl">
            {formatVND(metrics.monthTotal)}
          </div>
          <div className="mt-1 text-xs text-muted">
            Tháng {currentMonth.slice(5, 7)}/{currentYear}
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4 lg:p-5">
          <div className="text-xs font-medium text-muted">Lũy kế năm {currentYear}</div>
          <div className="mt-2 font-mono text-lg font-bold text-forest-900 tabular-nums lg:text-2xl">
            {formatVND(metrics.yearTotal)}
          </div>
          <div className="mt-1 text-xs text-muted">
            Ngưỡng {formatCompactVND(threshold)}
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-4 lg:p-5">
          <div className="text-xs font-medium text-muted">Giao dịch hợp lệ</div>
          <div className="mt-2 font-mono text-lg font-bold text-forest-900 tabular-nums lg:text-2xl">
            {metrics.count.toLocaleString('vi-VN')}
          </div>
          <div className="mt-1 text-xs text-muted">Chưa tính giao dịch hủy</div>
        </div>
      </section>

      {/* Expense vs Net Margin Summary Bar */}
      <section
        aria-label="Chi phí mua vào và chênh lệch"
        className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line bg-surface px-5 py-3.5 text-sm"
      >
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <div>
            <span className="text-xs text-muted">Chi phí tháng này: </span>
            <span className="font-mono font-semibold text-ink tabular-nums">
              {formatVND(metrics.monthExpense)}
            </span>
          </div>
          <div>
            <span className="text-xs text-muted">Chi phí lũy kế năm: </span>
            <span className="font-mono font-semibold text-ink tabular-nums">
              {formatVND(metrics.yearExpense)}
            </span>
          </div>
          <div>
            <span className="text-xs text-muted">Chênh lệch tháng (Thu − Chi): </span>
            <span
              className={`font-mono font-bold tabular-nums ${
                metrics.monthNet >= 0 ? 'text-emerald-700' : 'text-red-700'
              }`}
            >
              {formatVND(metrics.monthNet)}
            </span>
          </div>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('expense')}
          className="inline-flex items-center gap-1 whitespace-nowrap text-xs font-semibold text-forest-900 hover:underline"
        >
          Nhập chi phí ({metrics.expenseCount})
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </section>

      {/* Chart + Payment Summary Row */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-line bg-surface p-5 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-ink">Xu hướng doanh thu</h2>
              <p className="text-xs text-muted">Phân bổ theo phương thức thanh toán</p>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-canvas p-1">
              <button
                type="button"
                onClick={() => setChartMode('7d')}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  chartMode === '7d'
                    ? 'bg-white text-forest-900 shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                7 ngày qua
              </button>
              <button
                type="button"
                onClick={() => setChartMode('12m')}
                className={`whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  chartMode === '12m'
                    ? 'bg-white text-forest-900 shadow-sm'
                    : 'text-muted hover:text-ink'
                }`}
              >
                12 tháng ({currentYear})
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted">
            {PAYMENT_METHODS.map((pm) => (
              <span key={pm} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2.5 w-2.5 rounded-sm"
                  style={{ backgroundColor: PAYMENT_COLORS[pm] }}
                  aria-hidden="true"
                />
                {pm}
              </span>
            ))}
          </div>

          <div className="mt-4 h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={chartData}
                margin={{ top: 8, right: 8, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e6ebe8" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#5a6964', fontSize: 12 }}
                  axisLine={{ stroke: '#dbe2de' }}
                  tickLine={false}
                />
                <YAxis
                  tickFormatter={(v: number) => formatCompactVND(v)}
                  tick={{ fill: '#5a6964', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={54}
                />
                <Tooltip
                  formatter={(value: unknown, name: unknown) => [
                    formatVND(Number(value) || 0),
                    String(name ?? ''),
                  ]}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #dbe2de',
                    fontSize: '12px',
                    backgroundColor: '#ffffff',
                  }}
                />
                <Bar
                  dataKey="Tiền mặt"
                  stackId="rev"
                  fill={PAYMENT_COLORS['Tiền mặt']}
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="Chuyển khoản/QR"
                  stackId="rev"
                  fill={PAYMENT_COLORS['Chuyển khoản/QR']}
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="Ví/App"
                  stackId="rev"
                  fill={PAYMENT_COLORS['Ví/App']}
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="flex flex-col justify-between gap-4 rounded-xl border border-line bg-surface p-5 lg:col-span-4">
          <div>
            <h2 className="text-base font-bold text-ink">Thanh toán hôm nay</h2>
            <p className="text-xs text-muted">Cơ cấu thu ngày {formatDateVN(today)}</p>

            <div className="mt-5 space-y-4">
              {PAYMENT_METHODS.map((pm) => {
                const amt = metrics.todayByPayment[pm];
                const share =
                  metrics.todayTotal > 0 ? (amt / metrics.todayTotal) * 100 : 0;
                return (
                  <div key={pm}>
                    <div className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="text-muted">{pm}</span>
                      <span className="font-mono font-semibold text-ink tabular-nums">
                        {formatVND(amt)}
                      </span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${share}%`,
                          backgroundColor: PAYMENT_COLORS[pm],
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 border-t border-line pt-4">
            <div className="text-xs font-semibold text-muted">Thao tác nhanh</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onNavigate('book')}
                className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-forest-900 hover:bg-forest-50"
              >
                Mở sổ S1a
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('report')}
                className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-ink hover:bg-canvas"
              >
                Xuất báo cáo
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Transactions Table */}
      <section className="rounded-xl border border-line bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-ink">Giao dịch gần đây</h2>
            <p className="text-xs text-muted">
              8 dòng ghi nhận mới nhất chưa bị hủy
            </p>
          </div>
          {activeSales.length > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('sale')}
              className="whitespace-nowrap text-xs font-semibold text-forest-800 hover:underline"
            >
              Xem tất cả ({activeSales.length})
            </button>
          )}
        </div>

        {recentSales.length === 0 ? (
          <div className="px-5 py-12 text-center">
            <p className="text-sm font-semibold text-ink">
              Chưa có giao dịch nào được ghi nhận
            </p>
            <p className="mx-auto mt-1 max-w-md text-xs text-muted">
              Bắt đầu ghi nhận doanh thu hàng ngày hoặc nạp dữ liệu mẫu để xem trước biểu đồ và mẫu sổ S1a-HKD.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('sale')}
                className="min-h-[42px] whitespace-nowrap rounded-lg bg-gold-500 px-5 py-2 text-sm font-semibold text-forest-950 transition-colors hover:bg-gold-400"
              >
                Ghi giao dịch đầu tiên
              </button>
              <button
                type="button"
                onClick={onLoadSampleData}
                className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-forest-900 transition-colors hover:bg-canvas"
              >
                <Database className="h-4 w-4" aria-hidden="true" />
                Nạp dữ liệu mẫu
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-forest-50 text-left text-xs font-semibold text-forest-900">
                  <th className="whitespace-nowrap px-5 py-3">Ngày</th>
                  <th className="px-5 py-3">Diễn giải</th>
                  <th className="whitespace-nowrap px-5 py-3">Thanh toán</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right">Số tiền</th>
                  <th className="whitespace-nowrap px-5 py-3">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {recentSales.map((s) => (
                  <tr key={s.id} className="transition-colors hover:bg-canvas/60">
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-muted tabular-nums">
                      {formatDateVN(s.date)}
                    </td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-ink">{s.desc}</div>
                      {s.ref && (
                        <div className="font-mono text-xs text-muted">{s.ref}</div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">
                      {s.payment}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-mono font-semibold text-ink tabular-nums">
                      {formatVND(s.amount)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-xs font-medium text-emerald-700">
                      Đã ghi
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
