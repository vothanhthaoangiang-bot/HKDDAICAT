import { useEffect, useState } from 'react';
import { X, Download, FileText, AlertCircle } from 'lucide-react';
import type { InvoiceAttachment } from '../types/ledger';
import {
  formatFileSize,
  getInvoiceFile,
  isImageMime,
  isPdfMime,
  isXmlMime,
} from '../lib/invoiceFiles';

interface InvoiceViewerModalProps {
  attachment: InvoiceAttachment | null;
  invoiceLabel?: string;
  onClose: () => void;
}

export function InvoiceViewerModal({
  attachment,
  invoiceLabel,
  onClose,
}: InvoiceViewerModalProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [xmlText, setXmlText] = useState<string | null>(null);

  useEffect(() => {
    if (!attachment) return;
    let active = true;
    let createdUrl: string | null = null;

    setLoading(true);
    setError('');
    setObjectUrl(null);
    setXmlText(null);

    getInvoiceFile(attachment.id)
      .then(async (record) => {
        if (!active) return;
        if (!record) {
          setError(
            'Không tìm thấy tệp hóa đơn trên trình duyệt này (có thể dữ liệu được khôi phục từ thiết bị khác hoặc bộ nhớ trình duyệt đã bị xóa).'
          );
          return;
        }
        createdUrl = URL.createObjectURL(record.blob);
        setObjectUrl(createdUrl);

        if (isXmlMime(record.type, record.name)) {
          const text = await record.blob.text();
          if (active) setXmlText(text.slice(0, 60_000));
        }
      })
      .catch(() => {
        if (active) setError('Không thể đọc tệp hóa đơn đã lưu.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [attachment]);

  useEffect(() => {
    if (!attachment) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [attachment, onClose]);

  if (!attachment) return null;

  const isImage = isImageMime(attachment.type, attachment.name);
  const isPdf = isPdfMime(attachment.type, attachment.name);
  const isXml = isXmlMime(attachment.type, attachment.name);

  const handleDownload = () => {
    if (!objectUrl) return;
    const a = document.createElement('a');
    a.href = objectUrl;
    a.download = attachment.name;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="invoice-viewer-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-3.5">
          <div className="min-w-0">
            <h3
              id="invoice-viewer-title"
              className="truncate text-sm font-bold text-ink"
            >
              {attachment.name}
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              {invoiceLabel ? `${invoiceLabel} · ` : ''}
              {formatFileSize(attachment.size)}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            {objectUrl && (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg bg-forest-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-forest-800"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Tải xuống
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng xem hóa đơn"
              className="rounded-md p-1.5 text-muted hover:bg-canvas hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex min-h-[320px] flex-1 items-center justify-center overflow-auto bg-canvas p-4">
          {loading ? (
            <p className="text-sm text-muted">Đang tải tệp hóa đơn...</p>
          ) : error ? (
            <div className="flex max-w-md flex-col items-center gap-2 text-center">
              <AlertCircle className="h-6 w-6 text-amber-700" aria-hidden="true" />
              <p className="text-sm text-ink">{error}</p>
            </div>
          ) : !objectUrl ? null : isImage ? (
            <img
              src={objectUrl}
              alt={`Hóa đơn ${attachment.name}`}
              className="max-h-[72vh] w-auto max-w-full rounded-lg border border-line bg-white object-contain"
            />
          ) : isPdf ? (
            <iframe
              src={objectUrl}
              title={`Xem trước PDF ${attachment.name}`}
              className="h-[72vh] w-full rounded-lg border border-line bg-white"
            />
          ) : isXml && xmlText !== null ? (
            <pre className="max-h-[72vh] w-full overflow-auto rounded-lg border border-line bg-white p-4 font-mono text-xs leading-relaxed text-ink">
              {xmlText}
            </pre>
          ) : (
            <div className="flex flex-col items-center gap-3 text-center">
              <FileText className="h-10 w-10 text-muted" aria-hidden="true" />
              <p className="text-sm text-muted">
                Không hỗ trợ xem trước định dạng này. Vui lòng tải xuống để mở.
              </p>
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-forest-900 px-4 py-2 text-sm font-semibold text-white hover:bg-forest-800"
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                Tải tệp về máy
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
