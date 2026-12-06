import type { Category, OfflineSalePayload, Product } from "./types";

const DB_NAME = "pos_offline_db";
const DB_VERSION = 1;
const STORE_CATALOG = "catalog";
const STORE_QUEUE = "offline_sales";

export interface QueuedOfflineSale {
  idempotency_key: string;
  payload: OfflineSalePayload;
  grand_total: number;
  items_count: number;
  queued_at: string;
  status: "pending" | "conflict";
  conflict_reason?: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB not available"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_CATALOG)) {
        db.createObjectStore(STORE_CATALOG, { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains(STORE_QUEUE)) {
        db.createObjectStore(STORE_QUEUE, { keyPath: "idempotency_key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function saveOfflineCatalog(
  outletId: number,
  products: Product[],
  categories: Category[],
  serverTime: string
): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_CATALOG, "readwrite");
      tx.objectStore(STORE_CATALOG).put({
        key: `outlet_${outletId}`,
        products,
        categories,
        server_time: serverTime,
        saved_at: new Date().toISOString(),
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore storage quota or SSR errors
  }
}

export async function loadOfflineCatalog(outletId: number): Promise<{
  products: Product[];
  categories: Category[];
  server_time?: string;
} | null> {
  try {
    const db = await openDb();
    const record = await new Promise<{
      products: Product[];
      categories: Category[];
      server_time?: string;
    } | null>((resolve, reject) => {
      const tx = db.transaction(STORE_CATALOG, "readonly");
      const req = tx.objectStore(STORE_CATALOG).get(`outlet_${outletId}`);
      req.onsuccess = () => resolve(req.result ?? null);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return record;
  } catch {
    return null;
  }
}

export async function enqueueOfflineSale(item: QueuedOfflineSale): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    tx.objectStore(STORE_QUEUE).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function listQueuedOfflineSales(): Promise<QueuedOfflineSale[]> {
  try {
    const db = await openDb();
    const rows = await new Promise<QueuedOfflineSale[]>((resolve, reject) => {
      const tx = db.transaction(STORE_QUEUE, "readonly");
      const req = tx.objectStore(STORE_QUEUE).getAll();
      req.onsuccess = () => resolve((req.result as QueuedOfflineSale[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rows.sort((a, b) => a.queued_at.localeCompare(b.queued_at));
  } catch {
    return [];
  }
}

export async function removeQueuedOfflineSale(idempotencyKey: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    tx.objectStore(STORE_QUEUE).delete(idempotencyKey);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function markOfflineSaleConflict(
  idempotencyKey: string,
  reason: string
): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_QUEUE, "readwrite");
    const store = tx.objectStore(STORE_QUEUE);
    const getReq = store.get(idempotencyKey);
    getReq.onsuccess = () => {
      const existing = getReq.result as QueuedOfflineSale | undefined;
      if (existing) {
        store.put({ ...existing, status: "conflict", conflict_reason: reason });
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}
