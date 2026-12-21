export type PaymentMethod = 'Tiền mặt' | 'Chuyển khoản/QR' | 'Ví/App';

export type FilingPeriod = 'Tháng' | 'Quý' | 'Năm';

export type PageId =
  | 'dash'
  | 'sale'
  | 'expense'
  | 'book'
  | 'notice'
  | 'report'
  | 'setup';

export type BookPeriodKind = 'year' | 'quarter' | 'month' | 'custom';

export type TaxNoticePeriodKind = 'year' | 'h1' | 'h2' | 'custom';

export type TaxNoticePurpose = 'revenue_notice' | 'annual_return' | 'agency_unwithheld';

export type ExpenseCategory =
  | 'Nguyên liệu'
  | 'Đồ uống & Thực phẩm'
  | 'Bao bì & Vật tư'
  | 'Điện nước / Mặt bằng'
  | 'Nhân công'
  | 'Khác';

export interface BusinessProfile {
  name: string;
  tax: string;
  address: string;
  owner: string;
  id: string;
  phone: string;
  period: FilingPeriod;
  threshold: number;
}

export interface BusinessLocation {
  id: string;
  name: string;
  address: string;
}

export interface MenuItem {
  id: string;
  name: string;
  price: number;
}

export interface SaleEntry {
  id: string;
  date: string; // YYYY-MM-DD local date
  location: string;
  desc: string;
  amount: number;
  payment: PaymentMethod;
  ref: string;
  note: string;
  createdAt: string;
  updatedAt?: string;
  voided: boolean;
  voidReason?: string;
  voidedAt?: string;
}

export interface InvoiceAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  uploadedAt: string;
}

export interface ExpenseEntry {
  id: string;
  date: string; // YYYY-MM-DD ngày ghi sổ
  invoiceNo: string; // Số hóa đơn
  invoiceDate: string; // YYYY-MM-DD ngày hóa đơn
  location: string;
  supplier: string;
  desc: string;
  category: ExpenseCategory;
  amount: number;
  payment: PaymentMethod;
  note: string;
  invoiceAttachment?: InvoiceAttachment;
  createdAt: string;
  updatedAt?: string;
  voided: boolean;
  voidReason?: string;
  voidedAt?: string;
}

export interface TaxNoticeGroupRevenue {
  code: '1' | '2' | '3' | '4' | '5';
  label: string;
  revenue: number;
  vatExempt: number;
}

export interface TaxNoticeRecord {
  id: string;
  year: number;
  periodKind: TaxNoticePeriodKind;
  periodLabel: string;
  fromDate: string;
  toDate: string;
  locationId: string; // '' = all locations
  filingType: 'first' | 'supplement';
  supplementNo: number;
  purpose: TaxNoticePurpose;
  taxAuthority: string;
  taxAgentName: string;
  taxAgentCode: string;
  issuePlace: string;
  issueDate: string;
  groups: TaxNoticeGroupRevenue[];
  totalRevenue: number;
  totalVatExempt: number;
  note: string;
  savedAt: string;
}

export interface AuditEntry {
  at: string;
  action: string;
  tx: string;
  reason?: string;
}

export interface LedgerDatabase {
  profile: BusinessProfile;
  locations: BusinessLocation[];
  items: MenuItem[];
  sales: SaleEntry[];
  expenses: ExpenseEntry[];
  taxNotices: TaxNoticeRecord[];
  audit: AuditEntry[];
}

export const PAYMENT_METHODS: PaymentMethod[] = [
  'Tiền mặt',
  'Chuyển khoản/QR',
  'Ví/App',
];

export const FILING_PERIODS: FilingPeriod[] = ['Tháng', 'Quý', 'Năm'];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Nguyên liệu',
  'Đồ uống & Thực phẩm',
  'Bao bì & Vật tư',
  'Điện nước / Mặt bằng',
  'Nhân công',
  'Khác',
];

export const TAX_NOTICE_GROUPS: Array<{
  code: '1' | '2' | '3' | '4' | '5';
  label: string;
}> = [
  { code: '1', label: 'Phân phối, cung cấp hàng hóa' },
  { code: '2', label: 'Dịch vụ, xây dựng không bao thầu nguyên vật liệu' },
  { code: '3', label: 'Hoạt động cho thuê tài sản (trừ bất động sản)' },
  {
    code: '4',
    label: 'Sản xuất, vận tải, dịch vụ có gắn với hàng hóa, xây dựng có bao thầu nguyên vật liệu',
  },
  { code: '5', label: 'Hoạt động cung cấp sản phẩm nội dung thông tin số' },
];
