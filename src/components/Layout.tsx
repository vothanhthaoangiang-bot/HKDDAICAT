import type { ReactNode } from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  Receipt,
  BookOpen,
  FileCheck2,
  BarChart3,
  Settings,
  Coffee,
  Printer,
  Plus,
} from 'lucide-react';
import type { PageId } from '../types/ledger';

interface LayoutProps {
  activePage: PageId;
  businessName: string;
  onNavigate: (page: PageId) => void;
  onQuickPrint: () => void;
  children: ReactNode;
}

const NAV_ITEMS: Array<{
  id: PageId;
  label: string;
  shortLabel: string;
  icon: typeof LayoutDashboard;
  mobileTab?: boolean;
}> = [
  { id: 'dash', label: 'Tổng quan', shortLabel: 'Tổng quan', icon: LayoutDashboard, mobileTab: true },
  { id: 'sale', label: 'Nhập doanh thu', shortLabel: 'Thu', icon: PlusCircle, mobileTab: true },
  { id: 'expense', label: 'Chi phí mua vào', shortLabel: 'Chi phí', icon: Receipt, mobileTab: true },
  { id: 'book', label: 'Sổ S1a-HKD', shortLabel: 'Sổ S1a', icon: BookOpen, mobileTab: true },
  { id: 'notice', label: 'Thông báo 01/TKN', shortLabel: '01/TKN', icon: FileCheck2, mobileTab: true },
  { id: 'report', label: 'Báo cáo & Sao lưu', shortLabel: 'Báo cáo', icon: BarChart3, mobileTab: true },
  { id: 'setup', label: 'Thiết lập', shortLabel: 'Thiết lập', icon: Settings, mobileTab: false },
];

const PAGE_TITLES: Record<PageId, string> = {
  dash: 'Tổng quan doanh thu',
  sale: 'Nhập doanh thu',
  expense: 'Chi phí mua vào',
  book: 'Sổ doanh thu S1a-HKD',
  notice: 'Thông báo 01/TKN-CNKD',
  report: 'Báo cáo & Sao lưu',
  setup: 'Thiết lập hộ kinh doanh',
};

export function Layout({
  activePage,
  businessName,
  onNavigate,
  onQuickPrint,
  children,
}: LayoutProps) {
  const mobileNavItems = NAV_ITEMS.filter((i) => i.mobileTab);

  return (
    <div className="min-h-screen bg-canvas text-ink lg:flex">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:flex lg:w-[248px] lg:shrink-0 lg:flex-col lg:bg-forest-900 lg:text-white lg:sticky lg:top-0 lg:h-screen">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gold-500/20 text-gold-400">
            <Coffee className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-bold tracking-tight text-white">
              Sổ doanh thu
            </div>
            <div className="truncate text-xs text-white/65">
              Mẫu S1a-HKD
            </div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4" aria-label="Điều hướng chính">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`flex min-h-[42px] w-full items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-gold-500 text-forest-950 font-semibold'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/10 px-5 py-4 text-xs leading-relaxed text-white/60">
          <div className="truncate font-medium text-white/85">
            {businessName || 'Hộ kinh doanh chưa đặt tên'}
          </div>
          <div className="mt-1">Lưu trữ tại thiết bị · TT 152 &amp; TT 89/2026</div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Desktop & Mobile Top Header (single row, compact height) */}
        <header className="no-print sticky top-0 z-30 flex h-12 items-center justify-between gap-3 border-b border-line bg-surface px-4 lg:h-16 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 text-sm">
            <span className="font-bold text-forest-900 whitespace-nowrap lg:hidden">
              S1a-HKD
            </span>
            <span className="text-muted lg:hidden" aria-hidden="true">
              /
            </span>
            <span className="hidden text-muted whitespace-nowrap lg:inline">
              {businessName || 'Sổ doanh thu'}
            </span>
            <span className="hidden text-muted lg:inline" aria-hidden="true">
              /
            </span>
            <span className="truncate font-semibold text-ink">
              {PAGE_TITLES[activePage]}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {activePage === 'book' || activePage === 'notice' ? (
              <button
                type="button"
                onClick={onQuickPrint}
                className="inline-flex min-h-[36px] items-center gap-2 whitespace-nowrap rounded-lg bg-forest-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-forest-800 lg:min-h-[40px] lg:px-4 lg:text-sm"
              >
                <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">In / Lưu PDF</span>
              </button>
            ) : activePage !== 'sale' && activePage !== 'expense' ? (
              <button
                type="button"
                onClick={() => onNavigate('sale')}
                className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-forest-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-forest-800 lg:min-h-[40px] lg:px-4 lg:text-sm"
              >
                <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Nhập doanh thu</span>
              </button>
            ) : null}

            <button
              type="button"
              onClick={() => onNavigate('setup')}
              aria-label="Thiết lập hộ kinh doanh"
              className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors lg:hidden ${
                activePage === 'setup'
                  ? 'border-forest-900 bg-forest-900 text-white'
                  : 'border-line bg-surface text-ink hover:bg-canvas'
              }`}
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pt-5 pb-24 lg:px-8 lg:pt-7 lg:pb-12">
          {children}
          <footer className="no-print mt-10 border-t border-line pt-5 text-center text-xs text-muted">
            Lưu trữ cục bộ trên thiết bị · Không thay thế phần mềm hóa đơn điện tử hoặc tư vấn thuế chuyên nghiệp.
          </footer>
        </main>
      </div>

      {/* Mobile Bottom Navigation (56px height, total sticky 48+56=104px < 15% mobile viewport) */}
      <nav
        aria-label="Điều hướng di động"
        className="no-print fixed right-0 bottom-0 left-0 z-30 flex h-14 border-t border-line bg-surface lg:hidden"
      >
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[10px] font-medium transition-colors ${
                isActive ? 'text-forest-900 font-semibold' : 'text-muted hover:text-ink'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate whitespace-nowrap">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
