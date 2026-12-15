/**
 * The outbox: repair reports and receipts a driver made with no signal, kept on the phone
 * (IndexedDB) until they can be sent. Browser only.
 *
 * Each item belongs to the signed-in user who made it and is only ever sent, shown or counted for
 * that user, so a shared phone never sends one driver's report as another.
 *
 * Items remember how far they got (`repairId`, `uploadedPath`, photos still to upload), so a send that
 * drops halfway resumes instead of creating a second report or receipt.
 */

export type OutboxFile = { name: string; type: string; blob: Blob };

export type OutboxItem = {
  id: string;
  userId: string;
  type: "report" | "receipt";
  createdAt: string;
  /** The form's text fields, exactly as typed. */
  fields: Record<string, string>;
  /** Report photos still to upload, or the single receipt photo. */
  files: OutboxFile[];
  /** Receipt photo fingerprint, computed when it was saved. */
  sha256?: string;
  /** Set once the report itself is saved, so a retry only uploads the remaining photos. */
  repairId?: string;
  /** Set once the receipt photo is uploaded, so a retry can skip straight to filing it. */
  uploadedPath?: string;
  attempts: number;
  lastTriedAt?: string;
  /** "waiting" sends automatically; "rejected" needs the driver (the server refused it). */
  status: "waiting" | "rejected";
  message?: string;
  /** Report photos that couldn't be uploaded after the report was saved. */
  photosFailed?: number;
};

const DB = "novmack-outbox";
const STORE = "items";

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => {
      const store = req.result.createObjectStore(STORE, { keyPath: "id" });
      store.createIndex("userId", "userId");
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function run<T>(mode: IDBTransactionMode, fn: (store: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
  const db = await open();
  try {
    return await new Promise<T | undefined>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      let result: T | undefined;
      if (req) req.onsuccess = () => (result = req.result);
      tx.oncomplete = () => resolve(result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

export function outboxAvailable() {
  return typeof indexedDB !== "undefined";
}

export async function listOutbox(userId: string): Promise<OutboxItem[]> {
  const items = (await run<OutboxItem[]>("readonly", (s) => s.index("userId").getAll(userId))) ?? [];
  return sortItems(items);
}

export async function putOutbox(item: OutboxItem) {
  await run("readwrite", (s) => s.put(item));
  notify();
}

export async function removeOutbox(id: string) {
  await run("readwrite", (s) => s.delete(id));
  notify();
}

/** A new item, ready to save. */
export function newItem(userId: string, type: OutboxItem["type"], fields: Record<string, string>, files: OutboxFile[], sha256?: string): OutboxItem {
  return { id: crypto.randomUUID(), userId, type, createdAt: new Date().toISOString(), fields, files, sha256, attempts: 0, status: "waiting" };
}

// ── Change notifications, so every open outbox view updates (also across tabs). ──
type Listener = () => void;
const listeners = new Set<Listener>();
let channel: BroadcastChannel | null = null;

function notify() {
  listeners.forEach((l) => l());
  channel?.postMessage("changed");
}

export function subscribeOutbox(listener: Listener) {
  if (!channel && typeof BroadcastChannel !== "undefined") {
    channel = new BroadcastChannel(DB);
    channel.onmessage = () => listeners.forEach((l) => l());
  }
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

// ── Pure helpers (unit tested) ──

/** Oldest first, so reports go out in the order they were made. */
export function sortItems(items: OutboxItem[]) {
  return [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

/**
 * True when a failure means "no connection", so the item should wait and retry, rather than "the
 * server said no". A Server Action called with no network rejects with a TypeError ("Failed to
 * fetch" / "Load failed" / "NetworkError…"), and the browser reports itself offline.
 */
export function isNetworkError(err: unknown, online: boolean) {
  if (!online) return true;
  if (err instanceof TypeError) return true;
  const msg = err instanceof Error ? err.message : typeof err === "string" ? err : "";
  return /failed to fetch|load failed|networkerror|network request failed|fetch failed|connection/i.test(msg);
}

/** Wait before retry: 10 s, 20 s, 40 s … capped at 5 minutes. */
export function retryDelayMs(attempts: number) {
  return Math.min(10_000 * 2 ** Math.max(0, attempts - 1), 300_000);
}

/** One line describing an item, for the list on the driver's home screen. */
export function describeItem(item: OutboxItem) {
  if (item.type === "report") return item.fields.title?.trim() || "Problem report";
  const amount = Number(item.fields.amount?.replace(/[$,\s]/g, ""));
  const merchant = item.fields.merchant?.trim() || "Receipt";
  return Number.isFinite(amount) && amount > 0 ? `${merchant} · $${amount.toFixed(2)}` : merchant;
}
