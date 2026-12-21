import {
  TAX_NOTICE_GROUPS,
  type AuditEntry,
  type BusinessLocation,
  type ExpenseCategory,
  type ExpenseEntry,
  type FilingPeriod,
  type LedgerDatabase,
  type MenuItem,
  type PaymentMethod,
  type SaleEntry,
  type TaxNoticePeriodKind,
  type TaxNoticePurpose,
  type TaxNoticeRecord,
} from '../types/ledger';
import { generateId, getLocalDateString, getOffsetDateString } from './format';

export const STORAGE_KEY = 's1a_cafe_v1';

const VALID_PAYMENTS = new Set<PaymentMethod>([
  'Tiền mặt',
  'Chuyển khoản/QR',
  'Ví/App',
]);

const VALID_PERIODS = new Set<FilingPeriod>(['Tháng', 'Quý', 'Năm']);

const VALID_EXPENSE_CATEGORIES = new Set<ExpenseCategory>([
  'Nguyên liệu',
  'Đồ uống & Thực phẩm',
  'Bao bì & Vật tư',
  'Điện nước / Mặt bằng',
  'Nhân công',
  'Khác',
]);

export function createDefaultDatabase(): LedgerDatabase {
  return {
    profile: {
      name: '',
      tax: '',
      address: '',
      owner: '',
      id: '',
      phone: '',
      period: 'Tháng',
      threshold: 1_000_000_000,
    },
    locations: [{ id: 'loc-main', name: 'Điểm bán chính', address: '' }],
    items: [
      { id: 'i1', name: 'Cà phê đen', price: 18000 },
      { id: 'i2', name: 'Cà phê sữa', price: 22000 },
      { id: 'i3', name: 'Bạc xỉu', price: 25000 },
      { id: 'i4', name: 'Trà / nước giải khát', price: 15000 },
      { id: 'i5', name: 'Phở / bún', price: 35000 },
      { id: 'i6', name: 'Bánh mì', price: 20000 },
      { id: 'i7', name: 'Combo điểm tâm', price: 45000 },
    ],
    sales: [],
    expenses: [],
    taxNotices: [],
    audit: [],
  };
}

export function normalizeDatabase(raw: unknown): LedgerDatabase {
  const defaults = createDefaultDatabase();
  if (!raw || typeof raw !== 'object') return defaults;
  const obj = raw as Record<string, unknown>;

  const rawProfile = (obj.profile && typeof obj.profile === 'object'
    ? obj.profile
    : {}) as Record<string, unknown>;
  const periodCandidate = String(rawProfile.period ?? 'Tháng') as FilingPeriod;
  const thresholdNum = Number(rawProfile.threshold);

  const profile = {
    name: String(rawProfile.name ?? ''),
    tax: String(rawProfile.tax ?? ''),
    address: String(rawProfile.address ?? ''),
    owner: String(rawProfile.owner ?? ''),
    id: String(rawProfile.id ?? ''),
    phone: String(rawProfile.phone ?? ''),
    period: VALID_PERIODS.has(periodCandidate) ? periodCandidate : 'Tháng',
    threshold:
      Number.isFinite(thresholdNum) && thresholdNum > 0
        ? thresholdNum
        : 1_000_000_000,
  };

  const locations: BusinessLocation[] = Array.isArray(obj.locations)
    ? obj.locations
        .filter((l): l is Record<string, unknown> => Boolean(l && typeof l === 'object'))
        .map((l) => ({
          id: String(l.id ?? generateId('LOC')),
          name: String(l.name ?? 'Điểm bán').trim() || 'Điểm bán',
          address: String(l.address ?? ''),
        }))
    : defaults.locations;

  const items: MenuItem[] = Array.isArray(obj.items)
    ? obj.items
        .filter((i): i is Record<string, unknown> => Boolean(i && typeof i === 'object'))
        .map((i) => ({
          id: String(i.id ?? generateId('ITEM')),
          name: String(i.name ?? 'Món').trim() || 'Món',
          price: Math.max(0, Number(i.price) || 0),
        }))
    : defaults.items;

  const sales: SaleEntry[] = Array.isArray(obj.sales)
    ? obj.sales
        .filter((s): s is Record<string, unknown> => Boolean(s && typeof s === 'object'))
        .map((s) => {
          const paymentCandidate = String(s.payment ?? 'Tiền mặt') as PaymentMethod;
          return {
            id: String(s.id ?? generateId('TX')),
            date:
              typeof s.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s.date)
                ? s.date
                : getLocalDateString(),
            location: String(s.location ?? locations[0]?.id ?? 'loc-main'),
            desc:
              String(s.desc ?? '').trim() || 'Doanh thu bán hàng hóa, dịch vụ',
            amount: Math.max(0, Number(s.amount) || 0),
            payment: VALID_PAYMENTS.has(paymentCandidate)
              ? paymentCandidate
              : 'Tiền mặt',
            ref: String(s.ref ?? ''),
            note: String(s.note ?? ''),
            createdAt:
              typeof s.createdAt === 'string'
                ? s.createdAt
                : new Date().toISOString(),
            updatedAt:
              typeof s.updatedAt === 'string' ? s.updatedAt : undefined,
            voided: Boolean(s.voided),
            voidReason:
              typeof s.voidReason === 'string' ? s.voidReason : undefined,
            voidedAt: typeof s.voidedAt === 'string' ? s.voidedAt : undefined,
          };
        })
    : [];

  const expenses: ExpenseEntry[] = Array.isArray(obj.expenses)
    ? obj.expenses
        .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
        .map((e) => {
          const paymentCandidate = String(e.payment ?? 'Tiền mặt') as PaymentMethod;
          const categoryCandidate = String(e.category ?? 'Nguyên liệu') as ExpenseCategory;
          const validDate =
            typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date)
              ? e.date
              : getLocalDateString();
          const validInvoiceDate =
            typeof e.invoiceDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.invoiceDate)
              ? e.invoiceDate
              : validDate;
          const rawAtt =
            e.invoiceAttachment && typeof e.invoiceAttachment === 'object'
              ? (e.invoiceAttachment as Record<string, unknown>)
              : null;
          const invoiceAttachment =
            rawAtt && typeof rawAtt.id === 'string' && typeof rawAtt.name === 'string'
              ? {
                  id: rawAtt.id,
                  name: rawAtt.name,
                  type: String(rawAtt.type ?? 'application/octet-stream'),
                  size: Math.max(0, Number(rawAtt.size) || 0),
                  uploadedAt:
                    typeof rawAtt.uploadedAt === 'string'
                      ? rawAtt.uploadedAt
                      : new Date().toISOString(),
                }
              : undefined;

          return {
            id: String(e.id ?? generateId('CP')),
            date: validDate,
            invoiceNo: String(e.invoiceNo ?? '').trim(),
            invoiceDate: validInvoiceDate,
            location: String(e.location ?? locations[0]?.id ?? 'loc-main'),
            supplier: String(e.supplier ?? '').trim(),
            desc: String(e.desc ?? '').trim() || 'Chi phí mua vào',
            category: VALID_EXPENSE_CATEGORIES.has(categoryCandidate)
              ? categoryCandidate
              : 'Khác',
            amount: Math.max(0, Number(e.amount) || 0),
            payment: VALID_PAYMENTS.has(paymentCandidate)
              ? paymentCandidate
              : 'Tiền mặt',
            note: String(e.note ?? ''),
            invoiceAttachment,
            createdAt:
              typeof e.createdAt === 'string'
                ? e.createdAt
                : new Date().toISOString(),
            updatedAt:
              typeof e.updatedAt === 'string' ? e.updatedAt : undefined,
            voided: Boolean(e.voided),
            voidReason:
              typeof e.voidReason === 'string' ? e.voidReason : undefined,
            voidedAt: typeof e.voidedAt === 'string' ? e.voidedAt : undefined,
          };
        })
    : [];

  const audit: AuditEntry[] = Array.isArray(obj.audit)
    ? obj.audit
        .filter((a): a is Record<string, unknown> => Boolean(a && typeof a === 'object'))
        .map((a) => ({
          at:
            typeof a.at === 'string' ? a.at : new Date().toISOString(),
          action: String(a.action ?? ''),
          tx: String(a.tx ?? ''),
          reason: typeof a.reason === 'string' ? a.reason : '',
        }))
    : [];

  const taxNotices: TaxNoticeRecord[] = Array.isArray(obj.taxNotices)
    ? obj.taxNotices
        .filter((n): n is Record<string, unknown> => Boolean(n && typeof n === 'object'))
        .map((n) => {
          const periodKindRaw = String(n.periodKind ?? 'year');
          const periodKind: TaxNoticePeriodKind =
            periodKindRaw === 'h1' || periodKindRaw === 'h2' || periodKindRaw === 'custom'
              ? periodKindRaw
              : 'year';
          const purposeRaw = String(n.purpose ?? 'revenue_notice');
          const purpose: TaxNoticePurpose =
            purposeRaw === 'annual_return' || purposeRaw === 'agency_unwithheld'
              ? purposeRaw
              : 'revenue_notice';
          const rawGroups = Array.isArray(n.groups) ? n.groups : [];
          const groups = TAX_NOTICE_GROUPS.map((def) => {
            const found = rawGroups.find(
              (g): g is Record<string, unknown> =>
                Boolean(g && typeof g === 'object' && String((g as Record<string, unknown>).code) === def.code)
            );
            return {
              code: def.code,
              label: def.label,
              revenue: Math.max(0, Number(found?.revenue) || 0),
              vatExempt: Math.max(0, Number(found?.vatExempt) || 0),
            };
          });
          const totalRevenue = groups.reduce((acc, g) => acc + g.revenue, 0);
          const totalVatExempt = groups.reduce((acc, g) => acc + g.vatExempt, 0);
          return {
            id: String(n.id ?? generateId('TB')),
            year: Number(n.year) || new Date().getFullYear(),
            periodKind,
            periodLabel: String(n.periodLabel ?? `Năm ${new Date().getFullYear()}`),
            fromDate: String(n.fromDate ?? `${new Date().getFullYear()}-01-01`),
            toDate: String(n.toDate ?? getLocalDateString()),
            locationId: String(n.locationId ?? ''),
            filingType: n.filingType === 'supplement' ? 'supplement' : 'first',
            supplementNo: Math.max(1, Number(n.supplementNo) || 1),
            purpose,
            taxAuthority: String(n.taxAuthority ?? ''),
            taxAgentName: String(n.taxAgentName ?? ''),
            taxAgentCode: String(n.taxAgentCode ?? ''),
            issuePlace: String(n.issuePlace ?? ''),
            issueDate:
              typeof n.issueDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(n.issueDate)
                ? n.issueDate
                : getLocalDateString(),
            groups,
            totalRevenue,
            totalVatExempt,
            note: String(n.note ?? ''),
            savedAt:
              typeof n.savedAt === 'string' ? n.savedAt : new Date().toISOString(),
          };
        })
    : [];

  return {
    profile,
    locations: locations.length > 0 ? locations : defaults.locations,
    items,
    sales,
    expenses,
    taxNotices,
    audit,
  };
}

export function loadDatabase(): LedgerDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultDatabase();
    return normalizeDatabase(JSON.parse(raw));
  } catch {
    return createDefaultDatabase();
  }
}

export function saveDatabase(db: LedgerDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Handle storage quota silently at caller level if needed
  }
}

/**
 * Validate uploaded JSON backup structure strictly before restoration.
 */
export function parseBackupJSON(text: string): LedgerDatabase {
  const parsed = JSON.parse(text) as Record<string, unknown>;
  if (
    !parsed ||
    typeof parsed !== 'object' ||
    !parsed.profile ||
    typeof parsed.profile !== 'object' ||
    !Array.isArray(parsed.sales) ||
    !Array.isArray(parsed.locations)
  ) {
    throw new Error('Cấu trúc tệp sao lưu không hợp lệ.');
  }
  return normalizeDatabase(parsed);
}

/**
 * Explicit user-triggered sample data loader (never auto-run on mount).
 */
export function createSampleEntries(locationId: string): {
  sales: SaleEntry[];
  expenses: ExpenseEntry[];
  audit: AuditEntry[];
} {
  const nowIso = new Date().toISOString();
  const sampleSpecs: Array<{
    offset: number;
    desc: string;
    amount: number;
    payment: PaymentMethod;
    ref?: string;
    note?: string;
  }> = [
    { offset: -6, desc: 'Ca sáng – Tiền mặt', amount: 1_240_000, payment: 'Tiền mặt', note: 'Ghi tổng hợp cuối ca' },
    { offset: -6, desc: 'Ca sáng – Chuyển khoản/QR', amount: 890_000, payment: 'Chuyển khoản/QR', ref: 'QR-0612' },
    { offset: -5, desc: 'Ca sáng – Tiền mặt', amount: 1_480_000, payment: 'Tiền mặt', note: 'Ghi tổng hợp cuối ca' },
    { offset: -5, desc: 'Đơn mang đi điểm tâm', amount: 420_000, payment: 'Ví/App' },
    { offset: -4, desc: 'Ca sáng – Tiền mặt', amount: 1_310_000, payment: 'Tiền mặt' },
    { offset: -4, desc: 'Ca sáng – Chuyển khoản/QR', amount: 1_050_000, payment: 'Chuyển khoản/QR' },
    { offset: -3, desc: 'Ca sáng – Tiền mặt', amount: 1_620_000, payment: 'Tiền mặt' },
    { offset: -3, desc: 'Combo điểm tâm + cà phê', amount: 540_000, payment: 'Ví/App' },
    { offset: -2, desc: 'Ca sáng – Tiền mặt', amount: 1_890_000, payment: 'Tiền mặt' },
    { offset: -2, desc: 'Ca sáng – Chuyển khoản/QR', amount: 1_320_000, payment: 'Chuyển khoản/QR' },
    { offset: -1, desc: 'Ca sáng – Tiền mặt', amount: 1_550_000, payment: 'Tiền mặt' },
    { offset: -1, desc: 'Ca chiều – Chuyển khoản/QR', amount: 980_000, payment: 'Chuyển khoản/QR' },
    { offset: 0, desc: 'Cà phê sữa & bánh mì buổi sáng', amount: 685_000, payment: 'Tiền mặt' },
    { offset: 0, desc: 'Chuyển khoản bàn khách nhóm', amount: 520_000, payment: 'Chuyển khoản/QR', ref: 'VCB-8821' },
    { offset: 0, desc: 'Đơn giao qua ứng dụng', amount: 315_000, payment: 'Ví/App' },
  ];

  const sales: SaleEntry[] = sampleSpecs.map((spec, idx) => ({
    id: generateId('TX'),
    date: getOffsetDateString(spec.offset),
    location: locationId,
    desc: spec.desc,
    amount: spec.amount,
    payment: spec.payment,
    ref: spec.ref ?? '',
    note: spec.note ?? 'Dữ liệu mẫu minh họa',
    createdAt: new Date(Date.now() - (sampleSpecs.length - idx) * 60_000).toISOString(),
    voided: false,
  }));

  const expenseSpecs: Array<{
    offset: number;
    invoiceNo: string;
    supplier: string;
    desc: string;
    category: ExpenseCategory;
    amount: number;
    payment: PaymentMethod;
  }> = [
    {
      offset: -5,
      invoiceNo: 'HD-001084',
      supplier: 'NCC Cà phê Ban Mê',
      desc: 'Cà phê hạt rang xay (10kg)',
      category: 'Nguyên liệu',
      amount: 1_850_000,
      payment: 'Chuyển khoản/QR',
    },
    {
      offset: -3,
      invoiceNo: 'HD-004512',
      supplier: 'Đại lý Sữa & Đường Minh Phát',
      desc: 'Sữa đặc, sữa tươi không đường, đường cát',
      category: 'Đồ uống & Thực phẩm',
      amount: 1_120_000,
      payment: 'Tiền mặt',
    },
    {
      offset: -2,
      invoiceNo: 'HD-000219',
      supplier: 'Cửa hàng Bao bì An Phát',
      desc: 'Ly giấy, nắp, ống hút và túi mang đi',
      category: 'Bao bì & Vật tư',
      amount: 640_000,
      payment: 'Chuyển khoản/QR',
    },
    {
      offset: 0,
      invoiceNo: 'HD-000891',
      supplier: 'Lò bánh mì Thanh Bình',
      desc: 'Bánh mì nóng & nguyên liệu điểm tâm sáng',
      category: 'Đồ uống & Thực phẩm',
      amount: 460_000,
      payment: 'Tiền mặt',
    },
  ];

  const expenses: ExpenseEntry[] = expenseSpecs.map((spec, idx) => {
    const d = getOffsetDateString(spec.offset);
    return {
      id: generateId('CP'),
      date: d,
      invoiceNo: spec.invoiceNo,
      invoiceDate: d,
      location: locationId,
      supplier: spec.supplier,
      desc: spec.desc,
      category: spec.category,
      amount: spec.amount,
      payment: spec.payment,
      note: 'Dữ liệu mẫu minh họa',
      createdAt: new Date(Date.now() - (expenseSpecs.length - idx) * 60_000).toISOString(),
      voided: false,
    };
  });

  const audit: AuditEntry[] = [
    {
      at: nowIso,
      action: 'Nạp dữ liệu mẫu',
      tx: `${sales.length} doanh thu, ${expenses.length} chi phí`,
      reason: 'Người dùng nạp dữ liệu minh họa để trải nghiệm',
    },
  ];

  return { sales, expenses, audit };
}
