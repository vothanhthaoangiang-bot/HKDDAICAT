import * as XLSX from 'xlsx';
import type {
  ExpenseEntry,
  LedgerDatabase,
  PaymentMethod,
  SaleEntry,
  TaxNoticeRecord,
} from '../types/ledger';
import { formatDateVN, getLocalDateString, neutralizeCsvCell } from './format';

function triggerDownload(content: string | Blob, filename: string, mime?: string): void {
  const blob =
    content instanceof Blob
      ? content
      : new Blob([content], { type: mime ?? 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 500);
}

export function exportBackupJSON(db: LedgerDatabase): void {
  const fileName = `backup-so-doanh-thu-${getLocalDateString()}.json`;
  triggerDownload(JSON.stringify(db, null, 2), fileName, 'application/json;charset=utf-8');
}

export function exportSalesCSV(
  db: LedgerDatabase,
  salesToExport: SaleEntry[],
  fileSuffix = ''
): void {
  const locMap = new Map(db.locations.map((l) => [l.id, l.name]));
  const header = [
    'Ngày',
    'Điểm kinh doanh',
    'Diễn giải',
    'Phương thức thanh toán',
    'Số tiền VNĐ',
    'Mã chứng từ',
    'Ghi chú',
  ];

  const sorted = [...salesToExport].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)
  );

  const rows = [
    header,
    ...sorted.map((x) => [
      formatDateVN(x.date),
      locMap.get(x.location) ?? x.location,
      x.desc,
      x.payment,
      x.amount,
      x.ref,
      x.note,
    ]),
  ];

  const csv =
    '\ufeff' + rows.map((row) => row.map(neutralizeCsvCell).join(',')).join('\r\n');
  triggerDownload(
    csv,
    `so-doanh-thu${fileSuffix ? '-' + fileSuffix : ''}.csv`,
    'text/csv;charset=utf-8'
  );
}

export function exportExpensesCSV(
  db: LedgerDatabase,
  expensesToExport: ExpenseEntry[],
  fileSuffix = ''
): void {
  const locMap = new Map(db.locations.map((l) => [l.id, l.name]));
  const header = [
    'Ngày ghi sổ',
    'Ngày hóa đơn',
    'Số hóa đơn',
    'Nhà cung cấp',
    'Nội dung mua vào',
    'Phân loại',
    'Điểm kinh doanh',
    'Phương thức thanh toán',
    'Số tiền VNĐ',
    'Tệp hóa đơn',
    'Ghi chú',
  ];

  const sorted = [...expensesToExport].sort(
    (a, b) =>
      a.invoiceDate.localeCompare(b.invoiceDate) ||
      a.createdAt.localeCompare(b.createdAt)
  );

  const rows = [
    header,
    ...sorted.map((x) => [
      formatDateVN(x.date),
      formatDateVN(x.invoiceDate),
      x.invoiceNo,
      x.supplier,
      x.desc,
      x.category,
      locMap.get(x.location) ?? x.location,
      x.payment,
      x.amount,
      x.invoiceAttachment?.name ?? '',
      x.note,
    ]),
  ];

  const csv =
    '\ufeff' + rows.map((row) => row.map(neutralizeCsvCell).join(',')).join('\r\n');
  triggerDownload(
    csv,
    `chi-phi-mua-vao${fileSuffix ? '-' + fileSuffix : ''}.csv`,
    'text/csv;charset=utf-8'
  );
}

export function exportLedgerXLSX(
  db: LedgerDatabase,
  salesToExport: SaleEntry[],
  meta: { locationLabel: string; periodLabel: string },
  expensesToExport?: ExpenseEntry[]
): void {
  const locMap = new Map(db.locations.map((l) => [l.id, l.name]));
  const sorted = [...salesToExport].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt)
  );
  const grandTotal = sorted.reduce((acc, x) => acc + x.amount, 0);

  // Sheet 1: Official S1a-HKD Layout
  const s1aAoA: (string | number)[][] = [
    ['HỘ, CÁ NHÂN KINH DOANH:', db.profile.name || '........................', 'Mẫu số S1a-HKD'],
    ['Địa chỉ:', db.profile.address || '........................', '(Kèm theo Thông tư 152/2025/TT-BTC)'],
    ['Mã số thuế:', db.profile.tax || '........................', ''],
    ['Địa điểm kinh doanh:', meta.locationLabel, ''],
    ['Kỳ kê khai:', meta.periodLabel, 'Đơn vị tính: VNĐ'],
    [],
    ['SỔ DOANH THU BÁN HÀNG HÓA, DỊCH VỤ'],
    [],
    ['Ngày tháng (A)', 'Diễn giải (B)', 'Số tiền (1)', 'Phương thức (nội bộ)', 'Điểm bán (nội bộ)', 'Mã chứng từ'],
    ...sorted.map((x) => [
      formatDateVN(x.date),
      x.desc,
      x.amount,
      x.payment,
      locMap.get(x.location) ?? x.location,
      x.ref || '',
    ]),
    ['', 'TỔNG CỘNG', grandTotal, '', '', ''],
    [],
    ['', '', 'Ngày ...... tháng ...... năm ........'],
    ['', '', 'NGƯỜI ĐẠI DIỆN HỘ KINH DOANH'],
    ['', '', db.profile.owner || ''],
  ];

  const wsS1a = XLSX.utils.aoa_to_sheet(s1aAoA);
  wsS1a['!cols'] = [
    { wch: 24 },
    { wch: 44 },
    { wch: 22 },
    { wch: 20 },
    { wch: 22 },
    { wch: 18 },
  ];
  wsS1a['!merges'] = [{ s: { r: 6, c: 0 }, e: { r: 6, c: 2 } }];

  // Sheet 2: Daily Breakdown by Payment Method
  const byDay = new Map<string, Record<PaymentMethod, number>>();
  for (const s of sorted) {
    const bucket = byDay.get(s.date) ?? {
      'Tiền mặt': 0,
      'Chuyển khoản/QR': 0,
      'Ví/App': 0,
    };
    bucket[s.payment] += s.amount;
    byDay.set(s.date, bucket);
  }
  const days = [...byDay.keys()].sort();
  let sumCash = 0;
  let sumBank = 0;
  let sumWallet = 0;

  const dailyRows = days.map((day) => {
    const b = byDay.get(day)!;
    const total = b['Tiền mặt'] + b['Chuyển khoản/QR'] + b['Ví/App'];
    sumCash += b['Tiền mặt'];
    sumBank += b['Chuyển khoản/QR'];
    sumWallet += b['Ví/App'];
    return [formatDateVN(day), b['Tiền mặt'], b['Chuyển khoản/QR'], b['Ví/App'], total];
  });

  const dailyAoA: (string | number)[][] = [
    ['TỔNG HỢP DOANH THU THEO NGÀY VÀ PHƯƠNG THỨC THANH TOÁN'],
    [`Kỳ: ${meta.periodLabel} · Địa điểm: ${meta.locationLabel}`],
    [],
    ['Ngày', 'Tiền mặt (VNĐ)', 'Chuyển khoản/QR (VNĐ)', 'Ví/App (VNĐ)', 'Tổng cộng (VNĐ)'],
    ...dailyRows,
    ['TỔNG CỘNG', sumCash, sumBank, sumWallet, sumCash + sumBank + sumWallet],
  ];

  const wsDaily = XLSX.utils.aoa_to_sheet(dailyAoA);
  wsDaily['!cols'] = [{ wch: 16 }, { wch: 18 }, { wch: 22 }, { wch: 16 }, { wch: 20 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, wsS1a, 'S1a-HKD');
  XLSX.utils.book_append_sheet(wb, wsDaily, 'Bao-cao-ngay');

  // Optional Sheet 3: Purchase / Expense Ledger
  if (expensesToExport) {
    const sortedExp = [...expensesToExport].sort(
      (a, b) =>
        a.invoiceDate.localeCompare(b.invoiceDate) ||
        a.createdAt.localeCompare(b.createdAt)
    );
    const expTotal = sortedExp.reduce((acc, x) => acc + x.amount, 0);
    const expAoA: (string | number)[][] = [
      ['BẢNG KÊ CHI PHÍ MUA VÀO'],
      [`Kỳ: ${meta.periodLabel} · Địa điểm: ${meta.locationLabel}`],
      [],
      [
        'Số hóa đơn',
        'Ngày hóa đơn',
        'Ngày ghi sổ',
        'Nhà cung cấp',
        'Nội dung mua vào',
        'Phân loại',
        'Điểm bán',
        'Phương thức thanh toán',
        'Số tiền (VNĐ)',
        'Tệp hóa đơn',
        'Ghi chú',
      ],
      ...sortedExp.map((x) => [
        x.invoiceNo || '',
        formatDateVN(x.invoiceDate),
        formatDateVN(x.date),
        x.supplier || '',
        x.desc,
        x.category,
        locMap.get(x.location) ?? x.location,
        x.payment,
        x.amount,
        x.invoiceAttachment?.name ?? '',
        x.note || '',
      ]),
      ['', '', '', '', 'TỔNG CHI PHÍ', '', '', '', expTotal, '', ''],
    ];

    const wsExp = XLSX.utils.aoa_to_sheet(expAoA);
    wsExp['!cols'] = [
      { wch: 16 },
      { wch: 14 },
      { wch: 14 },
      { wch: 26 },
      { wch: 36 },
      { wch: 20 },
      { wch: 18 },
      { wch: 20 },
      { wch: 18 },
      { wch: 26 },
      { wch: 24 },
    ];
    XLSX.utils.book_append_sheet(wb, wsExp, 'Chi-phi-mua-vao');
  }

  XLSX.writeFile(wb, `So-doanh-thu-S1a-HKD-${getLocalDateString()}.xlsx`);
}

export function exportTaxNoticeXLSX(
  db: LedgerDatabase,
  notice: TaxNoticeRecord
): void {
  const purposeLabel =
    notice.purpose === 'revenue_notice'
      ? 'Thông báo doanh thu thực tế phát sinh'
      : notice.purpose === 'annual_return'
        ? 'Tờ khai thuế năm / đề nghị hoàn thuế TNCN nộp thừa'
        : 'Cá nhân làm đại lý xổ số, bảo hiểm, bán hàng đa cấp chưa khấu trừ thuế';

  const aoa: (string | number)[][] = [
    ['CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM', '', '', 'Mẫu số: 01/TKN-CNKD'],
    ['Độc lập - Tự do - Hạnh phúc', '', '', '(Ban hành kèm theo Thông tư số 89/2026/TT-BTC ngày 30/6/2026)'],
    [],
    ['THÔNG BÁO DOANH THU THỰC TẾ PHÁT SINH / TỜ KHAI THUẾ NĂM'],
    ['(Áp dụng đối với hộ kinh doanh, cá nhân kinh doanh)'],
    [],
    ['[01] Kỳ tính thuế:', notice.periodLabel, '', `[02] Lần đầu: ${notice.filingType === 'first' ? 'X' : ''}   [03] Bổ sung lần: ${notice.filingType === 'supplement' ? notice.supplementNo : ''}`],
    ['Hình thức kê khai:', purposeLabel, '', ''],
    ['[04] Người nộp thuế:', db.profile.name || ''],
    ['[05] Mã số thuế:', db.profile.tax || ''],
    ['Địa chỉ kinh doanh:', db.profile.address || ''],
    ['Người đại diện / CCCD:', `${db.profile.owner || ''}${db.profile.id ? ' - CCCD: ' + db.profile.id : ''}`],
    ['Số điện thoại:', db.profile.phone || ''],
    ['[06] Tên đại lý thuế / người nộp thay:', notice.taxAgentName || ''],
    ['[07] Mã số thuế đại lý thuế:', notice.taxAgentCode || ''],
    ['Kính gửi Cơ quan thuế:', notice.taxAuthority || ''],
    [],
    ['STT', 'Nhóm ngành nghề kinh doanh', 'Mã nhóm', 'Doanh thu thực tế phát sinh (VNĐ)', 'Trong đó: không chịu thuế GTGT (VNĐ)'],
    ...notice.groups.map((g, idx) => [
      idx + 1,
      g.label,
      `(${g.code})`,
      g.revenue,
      g.vatExempt,
    ]),
    ['', 'TỔNG CỘNG', '', notice.totalRevenue, notice.totalVatExempt],
    [],
    ['Ghi chú:', notice.note || ''],
    [],
    ['', '', '', `${notice.issuePlace || '......'}, ngày ${formatDateVN(notice.issueDate)}`],
    ['', '', '', 'NGƯỜI NỘP THUẾ / ĐẠI DIỆN HỘ KINH DOANH'],
    ['', '', '', db.profile.owner || ''],
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws['!cols'] = [
    { wch: 24 },
    { wch: 52 },
    { wch: 12 },
    { wch: 28 },
    { wch: 28 },
  ];
  ws['!merges'] = [
    { s: { r: 3, c: 0 }, e: { r: 3, c: 4 } },
    { s: { r: 4, c: 0 }, e: { r: 4, c: 4 } },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '01-TKN-CNKD');
  XLSX.writeFile(wb, `Thong-bao-01-TKN-CNKD-${notice.year}-${getLocalDateString()}.xlsx`);
}
