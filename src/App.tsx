import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  BusinessProfile,
  ExpenseCategory,
  ExpenseEntry,
  InvoiceAttachment,
  LedgerDatabase,
  PageId,
  PaymentMethod,
  SaleEntry,
  TaxNoticeRecord,
} from './types/ledger';
import {
  createSampleEntries,
  loadDatabase,
  saveDatabase,
} from './lib/storage';
import { generateId } from './lib/format';
import { Layout } from './components/Layout';
import { Toast, type ToastMessage } from './components/Toast';
import { SaleEditModal } from './components/SaleEditModal';
import { SaleVoidModal } from './components/SaleVoidModal';
import { ExpenseEditModal } from './components/ExpenseEditModal';
import { ExpenseVoidModal } from './components/ExpenseVoidModal';
import { InvoiceViewerModal } from './components/InvoiceViewerModal';
import { DashboardPage } from './pages/DashboardPage';
import { SaleEntryPage } from './pages/SaleEntryPage';
import { ExpensePage } from './pages/ExpensePage';
import { LedgerBookPage } from './pages/LedgerBookPage';
import { TaxNoticePage } from './pages/TaxNoticePage';
import { ReportPage } from './pages/ReportPage';
import { SetupPage } from './pages/SetupPage';

export default function App() {
  const [db, setDb] = useState<LedgerDatabase>(() => loadDatabase());
  const [activePage, setActivePage] = useState<PageId>('dash');
  const [editingSale, setEditingSale] = useState<SaleEntry | null>(null);
  const [voidingSale, setVoidingSale] = useState<SaleEntry | null>(null);
  const [editingExpense, setEditingExpense] = useState<ExpenseEntry | null>(null);
  const [voidingExpense, setVoidingExpense] = useState<ExpenseEntry | null>(null);
  const [viewingInvoice, setViewingInvoice] = useState<{
    attachment: InvoiceAttachment;
    label?: string;
  } | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    saveDatabase(db);
  }, [db]);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setToast({ id: Date.now(), type, text });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const handleAddSale = useCallback(
    (entry: {
      date: string;
      location: string;
      desc: string;
      amount: number;
      payment: PaymentMethod;
      ref: string;
      note: string;
    }) => {
      const nowIso = new Date().toISOString();
      const newSale: SaleEntry = {
        id: generateId('TX'),
        ...entry,
        createdAt: nowIso,
        voided: false,
      };
      setDb((prev) => ({
        ...prev,
        sales: [...prev.sales, newSale],
        audit: [
          ...prev.audit,
          { at: nowIso, action: 'Tạo giao dịch', tx: newSale.id, reason: '' },
        ],
      }));
      notify('success', 'Đã ghi nhận doanh thu.');
    },
    [notify]
  );

  const handleAddShift = useCallback(
    (shift: {
      date: string;
      location: string;
      name: string;
      cash: number;
      bank: number;
      wallet: number;
    }) => {
      const nowIso = new Date().toISOString();
      const pairs: Array<[PaymentMethod, number]> = [
        ['Tiền mặt', shift.cash],
        ['Chuyển khoản/QR', shift.bank],
        ['Ví/App', shift.wallet],
      ];
      const validRows = pairs.filter(([, amt]) => amt > 0);
      const newSales: SaleEntry[] = validRows.map(([payment, amount], idx) => ({
        id: generateId('TX'),
        date: shift.date,
        location: shift.location,
        desc: `${shift.name} – ${payment}`,
        amount,
        payment,
        ref: '',
        note: 'Ghi tổng hợp cuối ca',
        createdAt: new Date(Date.now() + idx).toISOString(),
        voided: false,
      }));

      setDb((prev) => ({
        ...prev,
        sales: [...prev.sales, ...newSales],
        audit: [
          ...prev.audit,
          ...newSales.map((s) => ({
            at: nowIso,
            action: 'Ghi tổng hợp ca',
            tx: s.id,
            reason: shift.name,
          })),
        ],
      }));
      notify(
        'success',
        `Đã ghi tổng hợp ca thành ${newSales.length} dòng riêng biệt.`
      );
    },
    [notify]
  );

  const handleSaveEditedSale = useCallback(
    (
      saleId: string,
      updates: {
        date: string;
        location: string;
        desc: string;
        amount: number;
        payment: PaymentMethod;
        ref: string;
        note: string;
      },
      reason: string
    ) => {
      const nowIso = new Date().toISOString();
      setDb((prev) => {
        const target = prev.sales.find((s) => s.id === saleId);
        if (!target) return prev;
        const summary = `${saleId}: ${target.amount.toLocaleString('vi-VN')} ₫ → ${updates.amount.toLocaleString('vi-VN')} ₫ (${updates.desc})`;
        return {
          ...prev,
          sales: prev.sales.map((s) =>
            s.id === saleId ? { ...s, ...updates, updatedAt: nowIso } : s
          ),
          audit: [
            ...prev.audit,
            { at: nowIso, action: 'Sửa giao dịch', tx: summary, reason },
          ],
        };
      });
      setEditingSale(null);
      notify('success', 'Đã cập nhật giao dịch và lưu nhật ký.');
    },
    [notify]
  );

  const handleConfirmVoidSale = useCallback(
    (saleId: string, reason: string) => {
      const nowIso = new Date().toISOString();
      setDb((prev) => ({
        ...prev,
        sales: prev.sales.map((s) =>
          s.id === saleId
            ? { ...s, voided: true, voidReason: reason, voidedAt: nowIso }
            : s
        ),
        audit: [
          ...prev.audit,
          { at: nowIso, action: 'Hủy giao dịch', tx: saleId, reason },
        ],
      }));
      setVoidingSale(null);
      notify('success', 'Đã hủy giao dịch và lưu lý do vào nhật ký.');
    },
    [notify]
  );

  const handleAddExpense = useCallback(
    (entry: {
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
    }) => {
      const nowIso = new Date().toISOString();
      const newExpense: ExpenseEntry = {
        id: generateId('CP'),
        ...entry,
        createdAt: nowIso,
        voided: false,
      };
      setDb((prev) => ({
        ...prev,
        expenses: [...prev.expenses, newExpense],
        audit: [
          ...prev.audit,
          {
            at: nowIso,
            action: 'Thêm chi phí mua vào',
            tx: `${newExpense.id}${newExpense.invoiceNo ? ` (HĐ: ${newExpense.invoiceNo})` : ''}${newExpense.invoiceAttachment ? ` · Tệp: ${newExpense.invoiceAttachment.name}` : ''}`,
            reason: '',
          },
        ],
      }));
      notify('success', 'Đã ghi nhận chi phí mua vào.');
    },
    [notify]
  );

  const handleSaveEditedExpense = useCallback(
    (
      expenseId: string,
      updates: {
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
      },
      reason: string
    ) => {
      const nowIso = new Date().toISOString();
      setDb((prev) => {
        const target = prev.expenses.find((e) => e.id === expenseId);
        if (!target) return prev;
        const summary = `${expenseId}${updates.invoiceNo ? ` (HĐ: ${updates.invoiceNo})` : ''}: ${target.amount.toLocaleString('vi-VN')} ₫ → ${updates.amount.toLocaleString('vi-VN')} ₫`;
        return {
          ...prev,
          expenses: prev.expenses.map((e) =>
            e.id === expenseId ? { ...e, ...updates, updatedAt: nowIso } : e
          ),
          audit: [
            ...prev.audit,
            { at: nowIso, action: 'Sửa chi phí mua vào', tx: summary, reason },
          ],
        };
      });
      setEditingExpense(null);
      notify('success', 'Đã cập nhật chi phí và lưu nhật ký.');
    },
    [notify]
  );

  const handleConfirmVoidExpense = useCallback(
    (expenseId: string, reason: string) => {
      const nowIso = new Date().toISOString();
      setDb((prev) => ({
        ...prev,
        expenses: prev.expenses.map((e) =>
          e.id === expenseId
            ? { ...e, voided: true, voidReason: reason, voidedAt: nowIso }
            : e
        ),
        audit: [
          ...prev.audit,
          { at: nowIso, action: 'Hủy chi phí mua vào', tx: expenseId, reason },
        ],
      }));
      setVoidingExpense(null);
      notify('success', 'Đã hủy khoản chi phí và lưu lý do vào nhật ký.');
    },
    [notify]
  );

  const handleSaveProfile = useCallback(
    (profile: BusinessProfile) => {
      const nowIso = new Date().toISOString();
      setDb((prev) => ({
        ...prev,
        profile,
        audit: [
          ...prev.audit,
          {
            at: nowIso,
            action: 'Cập nhật hồ sơ',
            tx: profile.name || 'Hồ sơ hộ kinh doanh',
            reason: '',
          },
        ],
      }));
      notify('success', 'Đã lưu hồ sơ hộ kinh doanh.');
    },
    [notify]
  );

  const handleAddLocation = useCallback(
    (name: string, address: string) => {
      setDb((prev) => ({
        ...prev,
        locations: [
          ...prev.locations,
          { id: generateId('LOC'), name, address },
        ],
      }));
      notify('success', 'Đã thêm điểm bán mới.');
    },
    [notify]
  );

  const handleRemoveLocation = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        locations: prev.locations.filter((l) => l.id !== id),
      }));
      notify('success', 'Đã xóa điểm bán khỏi danh mục.');
    },
    [notify]
  );

  const handleAddItem = useCallback(
    (name: string, price: number) => {
      setDb((prev) => ({
        ...prev,
        items: [...prev.items, { id: generateId('ITEM'), name, price }],
      }));
      notify('success', 'Đã thêm món vào danh mục nhanh.');
    },
    [notify]
  );

  const handleUpdateItem = useCallback(
    (id: string, name: string, price: number) => {
      setDb((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === id ? { ...item, name, price } : item
        ),
      }));
      notify('success', 'Đã cập nhật thông tin món.');
    },
    [notify]
  );

  const handleRemoveItem = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        items: prev.items.filter((i) => i.id !== id),
      }));
      notify('success', 'Đã xóa món khỏi danh mục.');
    },
    [notify]
  );

  const handleRestoreDatabase = useCallback(
    (nextDb: LedgerDatabase) => {
      setDb(nextDb);
      notify('success', 'Khôi phục dữ liệu từ bản sao lưu thành công.');
    },
    [notify]
  );

  const handleLoadSampleData = useCallback(() => {
    setDb((prev) => {
      const locId = prev.locations[0]?.id ?? 'loc-main';
      const { sales, expenses, audit } = createSampleEntries(locId);
      return {
        ...prev,
        sales: [...prev.sales, ...sales],
        expenses: [...prev.expenses, ...expenses],
        audit: [...prev.audit, ...audit],
      };
    });
    notify('success', 'Đã nạp dữ liệu mẫu doanh thu và hóa đơn mua vào.');
  }, [notify]);

  const handleSaveNotice = useCallback(
    (record: TaxNoticeRecord) => {
      const nowIso = new Date().toISOString();
      setDb((prev) => ({
        ...prev,
        taxNotices: [...prev.taxNotices, record],
        audit: [
          ...prev.audit,
          {
            at: nowIso,
            action: 'Lập thông báo 01/TKN-CNKD',
            tx: `${record.id}: ${record.periodLabel} (${record.totalRevenue.toLocaleString('vi-VN')} ₫)`,
            reason:
              record.filingType === 'first'
                ? 'Lần đầu'
                : `Bổ sung lần ${record.supplementNo}`,
          },
        ],
      }));
      notify('success', `Đã lưu thông báo 01/TKN-CNKD (${record.periodLabel}).`);
    },
    [notify]
  );

  const handleDeleteNotice = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        taxNotices: prev.taxNotices.filter((n) => n.id !== id),
      }));
      notify('success', 'Đã xóa bản lưu thông báo.');
    },
    [notify]
  );

  const handleNavigate = (page: PageId) => {
    setActivePage(page);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <Layout
        activePage={activePage}
        businessName={db.profile.name}
        onNavigate={handleNavigate}
        onQuickPrint={() => window.print()}
      >
        {activePage === 'dash' && (
          <DashboardPage
            db={db}
            onNavigate={handleNavigate}
            onLoadSampleData={handleLoadSampleData}
          />
        )}
        {activePage === 'sale' && (
          <SaleEntryPage
            db={db}
            onAddSale={handleAddSale}
            onAddShift={handleAddShift}
            onEditSale={setEditingSale}
            onVoidSale={setVoidingSale}
            onValidationError={(msg) => notify('error', msg)}
          />
        )}
        {activePage === 'expense' && (
          <ExpensePage
            db={db}
            onAddExpense={handleAddExpense}
            onEditExpense={setEditingExpense}
            onVoidExpense={setVoidingExpense}
            onPreviewAttachment={(attachment, label) =>
              setViewingInvoice({ attachment, label })
            }
            onNotify={notify}
          />
        )}
        {activePage === 'book' && (
          <LedgerBookPage db={db} onNotify={notify} />
        )}
        {activePage === 'notice' && (
          <TaxNoticePage
            db={db}
            onSaveNotice={handleSaveNotice}
            onDeleteNotice={handleDeleteNotice}
            onNotify={notify}
          />
        )}
        {activePage === 'report' && (
          <ReportPage
            db={db}
            onRestoreDatabase={handleRestoreDatabase}
            onNotify={notify}
          />
        )}
        {activePage === 'setup' && (
          <SetupPage
            db={db}
            onSaveProfile={handleSaveProfile}
            onAddLocation={handleAddLocation}
            onRemoveLocation={handleRemoveLocation}
            onAddItem={handleAddItem}
            onUpdateItem={handleUpdateItem}
            onRemoveItem={handleRemoveItem}
            onValidationError={(msg) => notify('error', msg)}
          />
        )}
      </Layout>

      <SaleEditModal
        sale={editingSale}
        locations={db.locations}
        onClose={() => setEditingSale(null)}
        onSave={handleSaveEditedSale}
      />

      <SaleVoidModal
        sale={voidingSale}
        onClose={() => setVoidingSale(null)}
        onConfirmVoid={handleConfirmVoidSale}
      />

      <ExpenseEditModal
        expense={editingExpense}
        locations={db.locations}
        onClose={() => setEditingExpense(null)}
        onPreviewAttachment={(attachment, label) =>
          setViewingInvoice({ attachment, label })
        }
        onSave={handleSaveEditedExpense}
      />

      <ExpenseVoidModal
        expense={voidingExpense}
        onClose={() => setVoidingExpense(null)}
        onConfirmVoid={handleConfirmVoidExpense}
      />

      <InvoiceViewerModal
        attachment={viewingInvoice?.attachment ?? null}
        invoiceLabel={viewingInvoice?.label}
        onClose={() => setViewingInvoice(null)}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </>
  );
}
