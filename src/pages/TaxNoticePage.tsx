import { useMemo, useState } from 'react';
import {
  Printer,
  FileSpreadsheet,
  Save,
  RefreshCw,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  FolderOpen,
} from 'lucide-react';
import {
  TAX_NOTICE_GROUPS,
  type LedgerDatabase,
  type TaxNoticeGroupRevenue,
  type TaxNoticePeriodKind,
  type TaxNoticePurpose,
  type TaxNoticeRecord,
} from '../types/ledger';
import {
  formatDateTimeVN,
  formatDateVN,
  formatNumber,
  formatVND,
  generateId,
  getLocalDateString,
} from '../lib/format';
import { exportTaxNoticeXLSX } from '../lib/export';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface TaxNoticePageProps {
  db: LedgerDatabase;
  onSaveNotice: (record: TaxNoticeRecord) => void;
  onDeleteNotice: (id: string) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}

function buildPeriodMeta(
  periodKind: TaxNoticePeriodKind,
  year: number,
  customFrom: string,
  customTo: string
): { from: string; to: string; label: string } {
  if (periodKind === 'h1') {
    return {
      from: `${year}-01-01`,
      to: `${year}-06-30`,
      label: `6 tháng đầu năm ${year}`,
    };
  }
  if (periodKind === 'h2') {
    return {
      from: `${year}-07-01`,
      to: `${year}-12-31`,
      label: `6 tháng cuối năm ${year}`,
    };
  }
  if (periodKind === 'custom') {
    const f = customFrom || `${year}-01-01`;
    const t = customTo || `${year}-12-31`;
    return {
      from: f,
      to: t,
      label: `Từ ${formatDateVN(f)} đến ${formatDateVN(t)}`,
    };
  }
  return {
    from: `${year}-01-01`,
    to: `${year}-12-31`,
    label: `Năm ${year}`,
  };
}

function makeDefaultGroups(initialRevenue: number): TaxNoticeGroupRevenue[] {
  return TAX_NOTICE_GROUPS.map((g) => ({
    code: g.code,
    label: g.label,
    // Default coffee & breakfast business revenue to Group (4): Dịch vụ có gắn với hàng hóa
    revenue: g.code === '4' ? initialRevenue : 0,
    vatExempt: 0,
  }));
}

export function TaxNoticePage({
  db,
  onSaveNotice,
  onDeleteNotice,
  onNotify,
}: TaxNoticePageProps) {
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);
  const [periodKind, setPeriodKind] = useState<TaxNoticePeriodKind>('year');
  const [customFrom, setCustomFrom] = useState(`${currentYear}-01-01`);
  const [customTo, setCustomTo] = useState(getLocalDateString());
  const [locationId, setLocationId] = useState('');
  const [filingType, setFilingType] = useState<'first' | 'supplement'>('first');
  const [supplementNo, setSupplementNo] = useState(1);
  const [purpose, setPurpose] = useState<TaxNoticePurpose>('revenue_notice');
  const [taxAuthority, setTaxAuthority] = useState('');
  const [taxAgentName, setTaxAgentName] = useState('');
  const [taxAgentCode, setTaxAgentCode] = useState('');
  const [issuePlace, setIssuePlace] = useState('');
  const [issueDate, setIssueDate] = useState(getLocalDateString());
  const [note, setNote] = useState('');
  const [deletingNotice, setDeletingNotice] = useState<TaxNoticeRecord | null>(null);

  const periodMeta = useMemo(
    () => buildPeriodMeta(periodKind, year, customFrom, customTo),
    [periodKind, year, customFrom, customTo]
  );

  // Actual revenue from S1a-HKD ledger for selected period & location
  const ledgerRevenue = useMemo(() => {
    return db.sales
      .filter((s) => {
        if (s.voided) return false;
        if (locationId && s.location !== locationId) return false;
        if (s.date < periodMeta.from || s.date > periodMeta.to) return false;
        return true;
      })
      .reduce((acc, s) => acc + s.amount, 0);
  }, [db.sales, locationId, periodMeta.from, periodMeta.to]);

  const [groups, setGroups] = useState<TaxNoticeGroupRevenue[]>(() =>
    makeDefaultGroups(ledgerRevenue)
  );

  const totalRevenue = useMemo(
    () => groups.reduce((acc, g) => acc + g.revenue, 0),
    [groups]
  );
  const totalVatExempt = useMemo(
    () => groups.reduce((acc, g) => acc + g.vatExempt, 0),
    [groups]
  );

  const revenueDiff = totalRevenue - ledgerRevenue;
  const threshold = db.profile.threshold || 1_000_000_000;
  const isOverThreshold = totalRevenue > threshold;

  const yearOptions = useMemo(() => {
    const set = new Set<number>([currentYear, currentYear - 1, currentYear + 1]);
    for (const s of db.sales) {
      const y = Number(s.date.slice(0, 4));
      if (Number.isFinite(y) && y > 2000) set.add(y);
    }
    return [...set].sort((a, b) => b - a);
  }, [currentYear, db.sales]);

  const syncFromLedger = (
    targetKind = periodKind,
    targetYear = year,
    targetFrom = customFrom,
    targetTo = customTo,
    targetLoc = locationId
  ) => {
    const meta = buildPeriodMeta(targetKind, targetYear, targetFrom, targetTo);
    const sum = db.sales
      .filter((s) => {
        if (s.voided) return false;
        if (targetLoc && s.location !== targetLoc) return false;
        if (s.date < meta.from || s.date > meta.to) return false;
        return true;
      })
      .reduce((acc, s) => acc + s.amount, 0);
    setGroups(makeDefaultGroups(sum));
    onNotify('success', `Đã lấy tổng doanh thu từ sổ S1a-HKD: ${formatVND(sum)}.`);
  };

  const handleGroupChange = (
    code: TaxNoticeGroupRevenue['code'],
    field: 'revenue' | 'vatExempt',
    rawVal: string
  ) => {
    const parsed = Math.max(0, Math.round(Number(rawVal) || 0));
    setGroups((prev) =>
      prev.map((g) => (g.code === code ? { ...g, [field]: parsed } : g))
    );
  };

  const buildCurrentRecord = (): TaxNoticeRecord => ({
    id: generateId('TB'),
    year,
    periodKind,
    periodLabel: periodMeta.label,
    fromDate: periodMeta.from,
    toDate: periodMeta.to,
    locationId,
    filingType,
    supplementNo: filingType === 'supplement' ? Math.max(1, supplementNo) : 1,
    purpose,
    taxAuthority: taxAuthority.trim(),
    taxAgentName: taxAgentName.trim(),
    taxAgentCode: taxAgentCode.trim(),
    issuePlace: issuePlace.trim(),
    issueDate: issueDate || getLocalDateString(),
    groups,
    totalRevenue,
    totalVatExempt,
    note: note.trim(),
    savedAt: new Date().toISOString(),
  });

  const handleSave = () => {
    onSaveNotice(buildCurrentRecord());
  };

  const handleExportXLSX = () => {
    try {
      exportTaxNoticeXLSX(db, buildCurrentRecord());
      onNotify('success', 'Đã xuất tệp Excel mẫu 01/TKN-CNKD.');
    } catch {
      onNotify('error', 'Không thể xuất tệp Excel. Vui lòng thử lại.');
    }
  };

  const handleLoadSavedNotice = (n: TaxNoticeRecord) => {
    setYear(n.year);
    setPeriodKind(n.periodKind);
    setCustomFrom(n.fromDate);
    setCustomTo(n.toDate);
    setLocationId(n.locationId);
    setFilingType(n.filingType);
    setSupplementNo(n.supplementNo);
    setPurpose(n.purpose);
    setTaxAuthority(n.taxAuthority);
    setTaxAgentName(n.taxAgentName);
    setTaxAgentCode(n.taxAgentCode);
    setIssuePlace(n.issuePlace);
    setIssueDate(n.issueDate);
    setNote(n.note);
    setGroups(n.groups);
    onNotify('success', `Đã mở lại bản lưu ${n.periodLabel}.`);
  };

  const [issueDay, issueMonth, issueYearStr] = formatDateVN(issueDate).split('/');

  const sortedSavedNotices = useMemo(
    () => [...db.taxNotices].sort((a, b) => b.savedAt.localeCompare(a.savedAt)),
    [db.taxNotices]
  );

  return (
    <div className="space-y-6">
      <div className="no-print">
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Thông báo doanh thu 01/TKN-CNKD
        </h1>
        <p className="text-sm text-muted">
          Lập Thông báo doanh thu thực tế phát sinh theo Mẫu số 01/TKN-CNKD ban hành kèm theo Thông tư số 89/2026/TT-BTC ngày 30/6/2026.
        </p>
      </div>

      {/* Controls & Data Input Card */}
      <section className="no-print space-y-5 rounded-xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
          <h2 className="text-base font-bold text-ink">Thông tin lập tờ khai</h2>
          <button
            type="button"
            onClick={() => syncFromLedger()}
            className="inline-flex min-h-[38px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-line bg-forest-50 px-3.5 py-1.5 text-xs font-semibold text-forest-900 hover:bg-forest-100"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Tự động lấy doanh thu từ sổ S1a
          </button>
        </div>

        {/* Reconciliation Banner */}
        <div
          className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-xs ${
            revenueDiff !== 0
              ? 'border-amber-200 bg-amber-50 text-amber-950'
              : 'border-emerald-200 bg-emerald-50/70 text-forest-950'
          }`}
        >
          {revenueDiff !== 0 ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
          )}
          <div className="leading-relaxed">
            <span>
              Doanh thu trên sổ S1a-HKD kỳ <strong>{periodMeta.label}</strong>:{' '}
              <strong className="font-mono tabular-nums">{formatVND(ledgerRevenue)}</strong> · Tổng kê khai trên mẫu 01/TKN-CNKD:{' '}
              <strong className="font-mono tabular-nums">{formatVND(totalRevenue)}</strong>.
            </span>
            {revenueDiff !== 0 && (
              <span className="ml-1 font-semibold">
                Chênh lệch {formatVND(Math.abs(revenueDiff))} — bấm &ldquo;Tự động lấy doanh thu từ sổ S1a&rdquo; để đồng bộ.
              </span>
            )}
            {isOverThreshold && (
              <div className="mt-1 font-semibold text-red-800">
                Lưu ý: Tổng doanh thu đang vượt ngưỡng cảnh báo {formatVND(threshold)}/năm. Hãy rà soát lại nghĩa vụ kê khai và phương pháp tính thuế.
              </div>
            )}
          </div>
        </div>

        {/* Period & Filing Type */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="tn-period" className="mb-1.5 block text-xs font-semibold text-ink">
              [01] Kỳ tính thuế
            </label>
            <select
              id="tn-period"
              value={periodKind}
              onChange={(e) => {
                const next = e.target.value as TaxNoticePeriodKind;
                setPeriodKind(next);
              }}
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            >
              <option value="year">Cả năm</option>
              <option value="h1">6 tháng đầu năm</option>
              <option value="h2">6 tháng cuối năm</option>
              <option value="custom">Tùy chọn khoảng ngày</option>
            </select>
          </div>
          <div>
            <label htmlFor="tn-year" className="mb-1.5 block text-xs font-semibold text-ink">
              Năm tính thuế
            </label>
            <select
              id="tn-year"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm text-ink"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="tn-loc" className="mb-1.5 block text-xs font-semibold text-ink">
              Phạm vi điểm kinh doanh
            </label>
            <select
              id="tn-loc"
              value={locationId}
              onChange={(e) => setLocationId(e.target.value)}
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
          <div>
            <label htmlFor="tn-filing" className="mb-1.5 block text-xs font-semibold text-ink">
              Trạng thái tờ khai
            </label>
            <div className="flex gap-2">
              <select
                id="tn-filing"
                value={filingType}
                onChange={(e) =>
                  setFilingType(e.target.value as 'first' | 'supplement')
                }
                className="min-h-[42px] flex-1 rounded-lg border border-line bg-white px-2.5 py-2 text-sm text-ink"
              >
                <option value="first">[02] Lần đầu</option>
                <option value="supplement">[03] Bổ sung</option>
              </select>
              {filingType === 'supplement' && (
                <input
                  type="number"
                  min="1"
                  max="99"
                  value={supplementNo}
                  onChange={(e) =>
                    setSupplementNo(Math.max(1, Number(e.target.value) || 1))
                  }
                  aria-label="Lần bổ sung"
                  className="min-h-[42px] w-16 rounded-lg border border-line bg-white px-2 py-2 text-center font-mono text-sm tabular-nums"
                />
              )}
            </div>
          </div>
        </div>

        {periodKind === 'custom' && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="tn-from" className="mb-1.5 block text-xs font-semibold text-ink">
                Từ ngày
              </label>
              <input
                id="tn-from"
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="tn-to" className="mb-1.5 block text-xs font-semibold text-ink">
                Đến ngày
              </label>
              <input
                id="tn-to"
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              />
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="tn-purpose" className="mb-1.5 block text-xs font-semibold text-ink">
              Mục đích nộp mẫu 01/TKN-CNKD
            </label>
            <select
              id="tn-purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value as TaxNoticePurpose)}
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            >
              <option value="revenue_notice">
                Thông báo doanh thu thực tế phát sinh (hộ DT từ 1 tỷ/năm trở xuống)
              </option>
              <option value="annual_return">
                Tờ khai thuế năm / đề nghị hoàn thuế TNCN nộp thừa
              </option>
              <option value="agency_unwithheld">
                Cá nhân làm đại lý xổ số, bảo hiểm, bán hàng đa cấp chưa khấu trừ
              </option>
            </select>
          </div>
          <div>
            <label htmlFor="tn-authority" className="mb-1.5 block text-xs font-semibold text-ink">
              Cơ quan thuế tiếp nhận
            </label>
            <input
              id="tn-authority"
              type="text"
              value={taxAuthority}
              onChange={(e) => setTaxAuthority(e.target.value)}
              placeholder="Ví dụ: Đội Thuế khu vực ... / Chi cục Thuế ..."
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="tn-agent-name" className="mb-1.5 block text-xs font-semibold text-ink">
              [06] Đại lý thuế / Người nộp thay
            </label>
            <input
              id="tn-agent-name"
              type="text"
              value={taxAgentName}
              onChange={(e) => setTaxAgentName(e.target.value)}
              placeholder="Không bắt buộc"
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="tn-agent-code" className="mb-1.5 block text-xs font-semibold text-ink">
              [07] MST đại lý thuế
            </label>
            <input
              id="tn-agent-code"
              type="text"
              value={taxAgentCode}
              onChange={(e) => setTaxAgentCode(e.target.value)}
              placeholder="Không bắt buộc"
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="tn-place" className="mb-1.5 block text-xs font-semibold text-ink">
              Địa danh lập tờ khai
            </label>
            <input
              id="tn-place"
              type="text"
              value={issuePlace}
              onChange={(e) => setIssuePlace(e.target.value)}
              placeholder="Ví dụ: An Giang"
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            />
          </div>
          <div>
            <label htmlFor="tn-date" className="mb-1.5 block text-xs font-semibold text-ink">
              Ngày lập thông báo
            </label>
            <input
              id="tn-date"
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            />
          </div>
        </div>

        {/* Revenue Allocation by Business Group */}
        <div>
          <h3 className="mb-2 text-sm font-bold text-ink">
            Phân bổ doanh thu theo nhóm ngành nghề kinh doanh
          </h3>
          <p className="mb-3 text-xs text-muted">
            Mặc định doanh thu hộ kinh doanh cà phê – điểm tâm được tổng hợp vào nhóm <strong>(4)</strong>. Bạn có thể tự điều chỉnh phân bổ nếu hộ có nhiều nhóm ngành nghề.
          </p>
          <div className="overflow-x-auto rounded-lg border border-line">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-forest-50 text-left text-xs font-semibold text-forest-900">
                  <th className="w-16 px-3 py-2.5 text-center">Mã</th>
                  <th className="px-3 py-2.5">Nhóm ngành nghề kinh doanh</th>
                  <th className="w-48 px-3 py-2.5 text-right">
                    Doanh thu thực tế (VNĐ)
                  </th>
                  <th className="w-48 px-3 py-2.5 text-right">
                    Không chịu thuế GTGT
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {groups.map((g) => (
                  <tr key={g.code}>
                    <td className="px-3 py-2 text-center font-mono text-xs font-semibold text-forest-900">
                      ({g.code})
                    </td>
                    <td className="px-3 py-2 text-xs text-ink sm:text-sm">
                      {g.label}
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        inputMode="numeric"
                        value={g.revenue || ''}
                        onChange={(e) =>
                          handleGroupChange(g.code, 'revenue', e.target.value)
                        }
                        placeholder="0"
                        aria-label={`Doanh thu nhóm ${g.code}`}
                        className="min-h-[38px] w-full rounded-md border border-line bg-white px-2.5 py-1.5 text-right font-mono text-sm tabular-nums"
                      />
                    </td>
                    <td className="px-3 py-2">
                      <input
                        type="number"
                        min="0"
                        step="1000"
                        inputMode="numeric"
                        value={g.vatExempt || ''}
                        onChange={(e) =>
                          handleGroupChange(g.code, 'vatExempt', e.target.value)
                        }
                        placeholder="0"
                        aria-label={`Không chịu thuế GTGT nhóm ${g.code}`}
                        className="min-h-[38px] w-full rounded-md border border-line bg-white px-2.5 py-1.5 text-right font-mono text-sm tabular-nums"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-line bg-forest-50/70 font-bold">
                  <td colSpan={2} className="px-3 py-2.5 text-right text-xs uppercase text-forest-900">
                    Tổng cộng
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-forest-900 tabular-nums">
                    {formatVND(totalRevenue)}
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono text-ink tabular-nums">
                    {formatVND(totalVatExempt)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        <div>
          <label htmlFor="tn-note" className="mb-1.5 block text-xs font-semibold text-ink">
            Ghi chú kèm thông báo (không bắt buộc)
          </label>
          <input
            id="tn-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ví dụ: Hộ kinh doanh hoạt động từ tháng 01/2026..."
            className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5 border-t border-line pt-4">
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg bg-gold-500 px-5 py-2 text-sm font-bold text-forest-950 hover:bg-gold-400"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            Lưu bản thông báo
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg bg-forest-900 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800"
          >
            <Printer className="h-4 w-4" aria-hidden="true" />
            In / Lưu PDF (A4)
          </button>
          <button
            type="button"
            onClick={handleExportXLSX}
            className="inline-flex min-h-[42px] items-center gap-2 whitespace-nowrap rounded-lg border border-line bg-surface px-4 py-2 text-sm font-semibold text-forest-900 hover:bg-forest-50"
          >
            <FileSpreadsheet className="h-4 w-4" aria-hidden="true" />
            Xuất Excel (.xlsx)
          </button>
        </div>
      </section>

      {/* Official Printable Form Sheet */}
      <article className="print-sheet mx-auto rounded-xl border border-line bg-white p-6 text-ink sm:p-10">
        {/* Top Header */}
        <div className="flex flex-col items-center justify-between gap-4 sm:flex-row sm:items-start">
          <div className="flex-1 text-center text-sm leading-snug">
            <div className="font-bold uppercase">
              Cộng hòa xã hội chủ nghĩa Việt Nam
            </div>
            <div className="font-semibold underline underline-offset-4">
              Độc lập - Tự do - Hạnh phúc
            </div>
          </div>

          <div className="w-full max-w-[260px] rounded border border-ink/50 px-3 py-2 text-center text-xs leading-snug">
            <div className="font-bold">Mẫu số: 01/TKN-CNKD</div>
            <div className="mt-0.5 italic">
              (Ban hành kèm theo Thông tư số 89/2026/TT-BTC ngày 30/6/2026 của Bộ trưởng Bộ Tài chính)
            </div>
          </div>
        </div>

        {/* Main Form Title */}
        <div className="mt-7 text-center">
          <h2 className="text-lg font-bold uppercase tracking-tight text-ink sm:text-xl">
            Thông báo doanh thu thực tế phát sinh / Tờ khai thuế năm
          </h2>
          <div className="mt-1 text-xs italic">
            (Áp dụng đối với hộ kinh doanh, cá nhân kinh doanh)
          </div>
        </div>

        {/* General Tax Indicators */}
        <div className="mt-6 space-y-2 text-sm leading-relaxed">
          <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <div>
              <strong>[01] Kỳ tính thuế:</strong> {periodMeta.label}{' '}
              <span className="text-xs text-muted">
                ({formatDateVN(periodMeta.from)} – {formatDateVN(periodMeta.to)})
              </span>
            </div>
            <div className="font-mono text-xs sm:text-sm">
              <strong>[02] Lần đầu:</strong>{' '}
              {filingType === 'first' ? '[ X ]' : '[   ]'}{' '}
              <strong className="ml-3">[03] Bổ sung lần thứ:</strong>{' '}
              {filingType === 'supplement' ? `[ ${supplementNo} ]` : '[ ... ]'}
            </div>
          </div>

          <div>
            <strong>Hình thức thực hiện:</strong>{' '}
            {purpose === 'revenue_notice' && (
              <span>[ X ] Thông báo doanh thu thực tế phát sinh</span>
            )}
            {purpose === 'annual_return' && (
              <span>[ X ] Tờ khai thuế năm / đề nghị xử lý thuế TNCN nộp thừa</span>
            )}
            {purpose === 'agency_unwithheld' && (
              <span>[ X ] Cá nhân làm đại lý xổ số, bảo hiểm, bán hàng đa cấp chưa khấu trừ thuế</span>
            )}
          </div>

          <div className="grid grid-cols-1 gap-1 pt-1 sm:grid-cols-2">
            <div>
              <strong>[04] Người nộp thuế:</strong>{' '}
              {db.profile.name || '................................'}
            </div>
            <div>
              <strong>[05] Mã số thuế:</strong>{' '}
              <span className="font-mono">
                {db.profile.tax || '........................'}
              </span>
            </div>
          </div>

          <div>
            <strong>Địa chỉ kinh doanh:</strong>{' '}
            {db.profile.address || '................................................'}
          </div>

          <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
            <div>
              <strong>Số CCCD/CMND:</strong>{' '}
              <span className="font-mono">
                {db.profile.id || '........................'}
              </span>
            </div>
            <div>
              <strong>Điện thoại:</strong>{' '}
              <span className="font-mono">
                {db.profile.phone || '........................'}
              </span>
            </div>
          </div>

          {(taxAgentName || taxAgentCode) && (
            <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
              <div>
                <strong>[06] Đại lý thuế / người nộp thay:</strong>{' '}
                {taxAgentName || '................'}
              </div>
              <div>
                <strong>[07] Mã số thuế đại lý thuế:</strong>{' '}
                <span className="font-mono">
                  {taxAgentCode || '................'}
                </span>
              </div>
            </div>
          )}

          <div className="pt-1">
            <strong>Kính gửi:</strong>{' '}
            {taxAuthority || 'Cơ quan thuế quản lý trực tiếp ................................'}
          </div>
        </div>

        {/* Section A: Revenue Table */}
        <div className="mt-6">
          <div className="mb-2 text-sm font-bold">
            A. KÊ KHAI DOANH THU THỰC TẾ PHÁT SINH TRONG KỲ
          </div>
          <div className="overflow-x-auto">
            <table className="print-table w-full border-collapse border border-ink/40 text-sm">
              <thead>
                <tr className="bg-forest-50 text-ink">
                  <th className="w-12 border border-ink/30 px-2 py-2 text-center font-semibold">
                    STT
                  </th>
                  <th className="border border-ink/30 px-3 py-2 text-left font-semibold">
                    Nhóm ngành nghề kinh doanh
                  </th>
                  <th className="w-20 border border-ink/30 px-2 py-2 text-center font-semibold">
                    Mã nhóm
                  </th>
                  <th className="w-[24%] border border-ink/30 px-3 py-2 text-right font-semibold">
                    Tổng doanh thu thực tế phát sinh (VNĐ)
                  </th>
                  <th className="w-[22%] border border-ink/30 px-3 py-2 text-right font-semibold">
                    Trong đó: không chịu thuế GTGT (VNĐ)
                  </th>
                </tr>
              </thead>
              <tbody>
                {groups.map((g, idx) => (
                  <tr key={g.code}>
                    <td className="border border-ink/30 px-2 py-2 text-center font-mono text-xs tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-ink/30 px-3 py-2">{g.label}</td>
                    <td className="border border-ink/30 px-2 py-2 text-center font-mono text-xs">
                      ({g.code})
                    </td>
                    <td className="border border-ink/30 px-3 py-2 text-right font-mono tabular-nums">
                      {formatNumber(g.revenue)}
                    </td>
                    <td className="border border-ink/30 px-3 py-2 text-right font-mono tabular-nums">
                      {formatNumber(g.vatExempt)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-forest-50/70 font-bold">
                  <td
                    colSpan={3}
                    className="border border-ink/30 px-3 py-2.5 text-right uppercase"
                  >
                    Tổng cộng
                  </td>
                  <td className="border border-ink/30 px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatNumber(totalRevenue)}
                  </td>
                  <td className="border border-ink/30 px-3 py-2.5 text-right font-mono tabular-nums">
                    {formatNumber(totalVatExempt)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          {note && (
            <p className="mt-3 text-xs italic text-ink">
              <strong>Ghi chú:</strong> {note}
            </p>
          )}
        </div>

        {/* Declaration & Signature */}
        <p className="mt-6 text-xs leading-relaxed text-ink">
          Tôi cam đoan số liệu khai trên là đúng và chịu trách nhiệm trước pháp luật về những số liệu đã khai./.
        </p>

        <div className="mt-8 flex justify-end">
          <div className="min-w-[280px] text-center text-sm leading-relaxed">
            <div className="italic">
              {issuePlace || '................'}, ngày {issueDay} tháng {issueMonth} năm {issueYearStr}
            </div>
            <div className="mt-1 font-bold uppercase">
              Người nộp thuế hoặc
              <br />
              Đại diện hợp pháp của người nộp thuế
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

        <p className="no-print mt-8 border-t border-line pt-4 text-xs leading-relaxed text-muted">
          Lưu ý nghiệp vụ: Biểu mẫu này hỗ trợ tổng hợp và in bản nháp để đối chiếu trước khi nộp trên eTax / eTax Mobile hoặc Cổng Dịch vụ công quốc gia. Thời hạn nộp thông báo doanh thu năm thông thường chậm nhất ngày 31/01 của năm dương lịch tiếp theo.
        </p>
      </article>

      {/* Saved Notices History */}
      <section className="no-print overflow-hidden rounded-xl border border-line bg-surface">
        <div className="border-b border-line px-5 py-4">
          <h2 className="text-base font-bold text-ink">
            Các bản thông báo đã lưu ({sortedSavedNotices.length})
          </h2>
          <p className="text-xs text-muted">
            Lưu trữ lịch sử các bản 01/TKN-CNKD đã lập để mở lại, in lại hoặc đối chiếu.
          </p>
        </div>

        {sortedSavedNotices.length === 0 ? (
          <div className="px-5 py-8 text-center text-sm text-muted">
            Chưa có bản thông báo nào được lưu. Bấm &ldquo;Lưu bản thông báo&rdquo; phía trên để lưu lịch sử.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line bg-forest-50 text-left text-xs font-semibold text-forest-900">
                  <th className="whitespace-nowrap px-5 py-3">Kỳ tính thuế</th>
                  <th className="whitespace-nowrap px-5 py-3">Loại</th>
                  <th className="whitespace-nowrap px-5 py-3">Ngày lưu</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right">Tổng doanh thu</th>
                  <th className="whitespace-nowrap px-5 py-3 text-right">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {sortedSavedNotices.map((n) => (
                  <tr key={n.id} className="hover:bg-canvas/60">
                    <td className="px-5 py-3">
                      <div className="font-semibold text-ink">{n.periodLabel}</div>
                      <div className="font-mono text-xs text-muted">{n.id}</div>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-muted">
                      {n.filingType === 'first'
                        ? 'Lần đầu'
                        : `Bổ sung lần ${n.supplementNo}`}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 font-mono text-xs text-muted tabular-nums">
                      {formatDateTimeVN(n.savedAt)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right font-mono font-semibold text-ink tabular-nums">
                      {formatVND(n.totalRevenue)}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleLoadSavedNotice(n)}
                          className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-md border border-line bg-white px-2.5 py-1 text-xs font-semibold text-forest-900 hover:bg-forest-50"
                        >
                          <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                          Mở lại
                        </button>
                        <button
                          type="button"
                          onClick={() => exportTaxNoticeXLSX(db, n)}
                          className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-md border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink hover:bg-canvas"
                        >
                          Excel
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeletingNotice(n)}
                          aria-label="Xóa bản lưu"
                          className="inline-flex min-h-[34px] items-center rounded-md border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <ConfirmDialog
        open={Boolean(deletingNotice)}
        title="Xóa bản lưu thông báo 01/TKN-CNKD?"
        description={
          deletingNotice
            ? `Bản lưu kỳ "${deletingNotice.periodLabel}" (${deletingNotice.id}) sẽ bị xóa khỏi danh sách lịch sử.`
            : ''
        }
        confirmLabel="Xóa bản lưu"
        destructive
        onConfirm={() => {
          if (deletingNotice) onDeleteNotice(deletingNotice.id);
          setDeletingNotice(null);
        }}
        onCancel={() => setDeletingNotice(null)}
      />
    </div>
  );
}
