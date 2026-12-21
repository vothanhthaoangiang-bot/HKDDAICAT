import type { InvoiceAttachment } from '../types/ledger';
import { generateId } from './format';

const DB_NAME = 's1a_invoice_files_v1';
const DB_VERSION = 1;
const STORE_NAME = 'files';

export const MAX_INVOICE_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ACCEPTED_INVOICE_TYPES =
  'image/jpeg,image/png,image/webp,application/pdf,text/xml,application/xml,.pdf,.jpg,.jpeg,.png,.webp,.xml';

interface StoredInvoiceRecord {
  id: string;
  name: string;
  type: string;
  size: number;
  uploadedAt: string;
  blob: Blob;
}

function openInvoiceDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Không mở được kho lưu trữ tệp.'));
  });
}

export async function saveInvoiceFile(file: File): Promise<InvoiceAttachment> {
  if (file.size > MAX_INVOICE_FILE_BYTES) {
    throw new Error('Dung lượng tệp vượt quá 10 MB. Vui lòng chọn tệp nhỏ hơn.');
  }

  const db = await openInvoiceDb();
  const id = generateId('FILE');
  const uploadedAt = new Date().toISOString();
  const record: StoredInvoiceRecord = {
    id,
    name: file.name,
    type: file.type || guessMimeType(file.name),
    size: file.size,
    uploadedAt,
    blob: file,
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.put(record);
    tx.oncomplete = () => {
      db.close();
      resolve({
        id: record.id,
        name: record.name,
        type: record.type,
        size: record.size,
        uploadedAt: record.uploadedAt,
      });
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Không thể lưu tệp hóa đơn.'));
    };
  });
}

export async function getInvoiceFile(id: string): Promise<StoredInvoiceRecord | null> {
  const db = await openInvoiceDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const req = store.get(id);
    req.onsuccess = () => {
      db.close();
      resolve((req.result as StoredInvoiceRecord | undefined) ?? null);
    };
    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Không thể đọc tệp hóa đơn.'));
    };
  });
}

export async function deleteInvoiceFile(id: string): Promise<void> {
  const db = await openInvoiceDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    store.delete(id);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Không thể xóa tệp hóa đơn.'));
    };
  });
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 1024) return `${bytes || 0} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function isImageMime(type: string, name: string): boolean {
  return (
    type.startsWith('image/') ||
    /\.(jpe?g|png|webp|gif)$/i.test(name)
  );
}

export function isPdfMime(type: string, name: string): boolean {
  return type === 'application/pdf' || /\.pdf$/i.test(name);
}

export function isXmlMime(type: string, name: string): boolean {
  return (
    type === 'text/xml' ||
    type === 'application/xml' ||
    /\.xml$/i.test(name)
  );
}

function guessMimeType(filename: string): string {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.xml')) return 'application/xml';
  if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) return 'image/jpeg';
  return 'application/octet-stream';
}
