import { useEffect, useState, type FormEvent } from 'react';
import { Trash2, Plus, Pencil, Check, X } from 'lucide-react';
import {
  FILING_PERIODS,
  type BusinessLocation,
  type BusinessProfile,
  type FilingPeriod,
  type LedgerDatabase,
  type MenuItem,
} from '../types/ledger';
import { formatVND } from '../lib/format';
import { ConfirmDialog } from '../components/ConfirmDialog';

interface SetupPageProps {
  db: LedgerDatabase;
  onSaveProfile: (profile: BusinessProfile) => void;
  onAddLocation: (name: string, address: string) => void;
  onRemoveLocation: (id: string) => void;
  onAddItem: (name: string, price: number) => void;
  onUpdateItem: (id: string, name: string, price: number) => void;
  onRemoveItem: (id: string) => void;
  onValidationError: (msg: string) => void;
}

export function SetupPage({
  db,
  onSaveProfile,
  onAddLocation,
  onRemoveLocation,
  onAddItem,
  onUpdateItem,
  onRemoveItem,
  onValidationError,
}: SetupPageProps) {
  // Profile state
  const [name, setName] = useState(db.profile.name);
  const [tax, setTax] = useState(db.profile.tax);
  const [address, setAddress] = useState(db.profile.address);
  const [owner, setOwner] = useState(db.profile.owner);
  const [idCard, setIdCard] = useState(db.profile.id);
  const [phone, setPhone] = useState(db.profile.phone);
  const [period, setPeriod] = useState<FilingPeriod>(db.profile.period);
  const [threshold, setThreshold] = useState(String(db.profile.threshold));

  useEffect(() => {
    setName(db.profile.name);
    setTax(db.profile.tax);
    setAddress(db.profile.address);
    setOwner(db.profile.owner);
    setIdCard(db.profile.id);
    setPhone(db.profile.phone);
    setPeriod(db.profile.period);
    setThreshold(String(db.profile.threshold));
  }, [db.profile]);

  // Add location state
  const [locName, setLocName] = useState('');
  const [locAddress, setLocAddress] = useState('');
  const [deletingLocation, setDeletingLocation] = useState<BusinessLocation | null>(null);

  // Add & edit item state
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [editItemName, setEditItemName] = useState('');
  const [editItemPrice, setEditItemPrice] = useState('');

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    const parsedThreshold = Number(threshold);
    onSaveProfile({
      name: name.trim(),
      tax: tax.trim(),
      address: address.trim(),
      owner: owner.trim(),
      id: idCard.trim(),
      phone: phone.trim(),
      period,
      threshold:
        Number.isFinite(parsedThreshold) && parsedThreshold > 0
          ? parsedThreshold
          : 1_000_000_000,
    });
  };

  const handleAddLocation = (e: FormEvent) => {
    e.preventDefault();
    if (!locName.trim()) {
      onValidationError('Vui lòng nhập tên điểm bán.');
      return;
    }
    onAddLocation(locName.trim(), locAddress.trim());
    setLocName('');
    setLocAddress('');
  };

  const handleAddItem = (e: FormEvent) => {
    e.preventDefault();
    const priceNum = Number(itemPrice);
    if (!itemName.trim() || !Number.isFinite(priceNum) || priceNum <= 0) {
      onValidationError('Nhập tên món và giá lớn hơn 0.');
      return;
    }
    onAddItem(itemName.trim(), Math.round(priceNum));
    setItemName('');
    setItemPrice('');
  };

  const startEditItem = (item: MenuItem) => {
    setEditingItemId(item.id);
    setEditItemName(item.name);
    setEditItemPrice(String(item.price));
  };

  const commitEditItem = (id: string) => {
    const priceNum = Number(editItemPrice);
    if (!editItemName.trim() || !Number.isFinite(priceNum) || priceNum <= 0) {
      onValidationError('Tên món và giá bán phải hợp lệ.');
      return;
    }
    onUpdateItem(id, editItemName.trim(), Math.round(priceNum));
    setEditingItemId(null);
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Thiết lập hộ kinh doanh
        </h1>
        <p className="text-sm text-muted">
          Thông tin hồ sơ được hiển thị trực tiếp trên sổ S1a-HKD và tệp báo cáo Excel.
        </p>
      </div>

      {/* Business Profile */}
      <section className="rounded-xl border border-line bg-surface p-5">
        <h2 className="text-base font-bold text-ink">Hồ sơ hộ kinh doanh</h2>
        <form onSubmit={handleSaveProfile} className="mt-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="p-name" className="mb-1.5 block text-xs font-semibold text-ink">
                Tên hộ kinh doanh
              </label>
              <input
                id="p-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Hộ kinh doanh Cà phê ..."
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="p-tax" className="mb-1.5 block text-xs font-semibold text-ink">
                Mã số thuế
              </label>
              <input
                id="p-tax"
                type="text"
                value={tax}
                onChange={(e) => setTax(e.target.value)}
                placeholder="Mã số thuế"
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm text-ink"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="p-addr" className="mb-1.5 block text-xs font-semibold text-ink">
                Địa chỉ đăng ký kinh doanh
              </label>
              <input
                id="p-addr"
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Số nhà, đường, phường/xã, tỉnh/thành phố"
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="p-owner" className="mb-1.5 block text-xs font-semibold text-ink">
                Người đại diện (chủ hộ)
              </label>
              <input
                id="p-owner"
                type="text"
                value={owner}
                onChange={(e) => setOwner(e.target.value)}
                placeholder="Họ và tên"
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="p-id" className="mb-1.5 block text-xs font-semibold text-ink">
                Số CCCD
              </label>
              <input
                id="p-id"
                type="text"
                value={idCard}
                onChange={(e) => setIdCard(e.target.value)}
                placeholder="Số căn cước công dân"
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="p-phone" className="mb-1.5 block text-xs font-semibold text-ink">
                Số điện thoại
              </label>
              <input
                id="p-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Số điện thoại liên hệ"
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm text-ink"
              />
            </div>
            <div>
              <label htmlFor="p-period" className="mb-1.5 block text-xs font-semibold text-ink">
                Kỳ kê khai mặc định
              </label>
              <select
                id="p-period"
                value={period}
                onChange={(e) => setPeriod(e.target.value as FilingPeriod)}
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
              >
                {FILING_PERIODS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <div className="mb-1.5 flex items-baseline justify-between">
                <label htmlFor="p-threshold" className="text-xs font-semibold text-ink">
                  Ngưỡng cảnh báo doanh thu năm (VNĐ)
                </label>
                {Number(threshold) > 0 && (
                  <span className="font-mono text-xs text-muted tabular-nums">
                    {formatVND(Number(threshold))}
                  </span>
                )}
              </div>
              <input
                id="p-threshold"
                type="number"
                min="1"
                step="1000000"
                value={threshold}
                onChange={(e) => setThreshold(e.target.value)}
                className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm text-ink tabular-nums"
              />
            </div>
          </div>

          <div className="mt-5">
            <button
              type="submit"
              className="min-h-[42px] whitespace-nowrap rounded-lg bg-forest-900 px-5 py-2 text-sm font-semibold text-white hover:bg-forest-800"
            >
              Lưu hồ sơ
            </button>
          </div>
        </form>
      </section>

      {/* Locations Management */}
      <section className="rounded-xl border border-line bg-surface p-5">
        <h2 className="text-base font-bold text-ink">Địa điểm kinh doanh</h2>
        <form onSubmit={handleAddLocation} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-4">
            <label htmlFor="loc-name" className="mb-1.5 block text-xs font-semibold text-ink">
              Tên điểm bán
            </label>
            <input
              id="loc-name"
              type="text"
              value={locName}
              onChange={(e) => setLocName(e.target.value)}
              placeholder="Ví dụ: Quầy chính"
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            />
          </div>
          <div className="sm:col-span-6">
            <label htmlFor="loc-addr" className="mb-1.5 block text-xs font-semibold text-ink">
              Địa chỉ điểm bán
            </label>
            <input
              id="loc-addr"
              type="text"
              value={locAddress}
              onChange={(e) => setLocAddress(e.target.value)}
              placeholder="Địa chỉ (không bắt buộc)"
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-forest-900 px-3 py-2 text-sm font-semibold text-white hover:bg-forest-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Thêm
            </button>
          </div>
        </form>

        <div className="mt-4 divide-y divide-line border-t border-line">
          {db.locations.map((loc) => (
            <div key={loc.id} className="flex items-center justify-between gap-4 py-3 text-sm">
              <div className="min-w-0">
                <div className="font-semibold text-ink">{loc.name}</div>
                <div className="truncate text-xs text-muted">
                  {loc.address || 'Chưa cập nhật địa chỉ'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (db.locations.length <= 1) {
                    onValidationError('Cần giữ ít nhất một điểm bán.');
                    return;
                  }
                  setDeletingLocation(loc);
                }}
                className="inline-flex min-h-[34px] shrink-0 items-center gap-1 whitespace-nowrap rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Xóa
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Quick Menu Items */}
      <section className="rounded-xl border border-line bg-surface p-5">
        <h2 className="text-base font-bold text-ink">Danh mục món nhanh</h2>
        <form onSubmit={handleAddItem} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-6">
            <label htmlFor="item-name" className="mb-1.5 block text-xs font-semibold text-ink">
              Tên món
            </label>
            <input
              id="item-name"
              type="text"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
              placeholder="Ví dụ: Cà phê muối"
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink"
            />
          </div>
          <div className="sm:col-span-4">
            <label htmlFor="item-price" className="mb-1.5 block text-xs font-semibold text-ink">
              Giá mặc định (VNĐ)
            </label>
            <input
              id="item-price"
              type="number"
              min="0"
              step="1000"
              inputMode="numeric"
              value={itemPrice}
              onChange={(e) => setItemPrice(e.target.value)}
              placeholder="25000"
              className="min-h-[42px] w-full rounded-lg border border-line bg-white px-3 py-2 font-mono text-sm text-ink tabular-nums"
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-forest-900 px-3 py-2 text-sm font-semibold text-white hover:bg-forest-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Thêm món
            </button>
          </div>
        </form>

        <div className="mt-4 divide-y divide-line border-t border-line">
          {db.items.map((item) => {
            const isEditing = editingItemId === item.id;
            return (
              <div key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm">
                {isEditing ? (
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={editItemName}
                      onChange={(e) => setEditItemName(e.target.value)}
                      className="min-h-[36px] flex-1 min-w-[140px] rounded-md border border-line bg-white px-2.5 py-1 text-sm"
                      aria-label="Tên món"
                    />
                    <input
                      type="number"
                      min="1"
                      step="1000"
                      value={editItemPrice}
                      onChange={(e) => setEditItemPrice(e.target.value)}
                      className="min-h-[36px] w-32 rounded-md border border-line bg-white px-2.5 py-1 font-mono text-sm tabular-nums"
                      aria-label="Giá món"
                    />
                    <button
                      type="button"
                      onClick={() => commitEditItem(item.id)}
                      aria-label="Lưu món"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-forest-900 text-white hover:bg-forest-800"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingItemId(null)}
                      aria-label="Hủy sửa"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-line bg-surface text-muted hover:bg-canvas"
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="min-w-0">
                      <span className="font-medium text-ink">{item.name}</span>
                      <span className="mx-2 text-muted" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-mono font-semibold text-forest-800 tabular-nums">
                        {formatVND(item.price)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEditItem(item)}
                        className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-md border border-line bg-white px-2.5 py-1 text-xs font-semibold text-forest-900 hover:bg-forest-50"
                      >
                        <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        Sửa
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.id)}
                        className="inline-flex min-h-[34px] items-center gap-1 whitespace-nowrap rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Xóa
                      </button>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Storage & Role Guidance */}
      <section className="rounded-xl border border-line bg-surface p-5">
        <h2 className="text-base font-bold text-ink">
          Phân quyền & bảo mật – định hướng triển khai
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Phiên bản chạy cục bộ hiện tại chưa bật đăng nhập đa người dùng. Khi triển khai đồng bộ đám mây cần tối thiểu hai vai trò: <strong className="text-ink">Thu ngân</strong> (tạo giao dịch, không sửa/xóa giao dịch đã chốt) và <strong className="text-ink">Chủ hộ</strong> (duyệt sửa/hủy, xem và xuất báo cáo, quản lý thiết lập). Mọi thao tác điều chỉnh hiện đều đã được ghi lại thời điểm và lý do trong mục <strong className="text-ink">Báo cáo &gt; Nhật ký điều chỉnh</strong>.
        </p>
      </section>

      <ConfirmDialog
        open={Boolean(deletingLocation)}
        title="Xóa điểm bán khỏi danh mục?"
        description={
          deletingLocation
            ? `Điểm bán "${deletingLocation.name}" sẽ được gỡ khỏi danh mục chọn mới. Các giao dịch cũ vẫn giữ nguyên mã điểm bán để bảo toàn dữ liệu đối chiếu.`
            : ''
        }
        confirmLabel="Xóa điểm bán"
        destructive
        onConfirm={() => {
          if (deletingLocation) onRemoveLocation(deletingLocation.id);
          setDeletingLocation(null);
        }}
        onCancel={() => setDeletingLocation(null)}
      />
    </div>
  );
}
