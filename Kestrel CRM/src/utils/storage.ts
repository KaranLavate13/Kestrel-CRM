import type { CRMDataSnapshot } from '../types/crm';

const LS_KEY = 'kestrel_crm_workspace_v2';
const IDB_NAME = 'kestrel_crm_idb';
const IDB_STORE = 'workspace_snapshots';
const IDB_RECORD_KEY = 'primary_snapshot_v2';

function openIDB(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const request = window.indexedDB.open(IDB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveToIndexedDB(snapshot: CRMDataSnapshot): Promise<boolean> {
  const db = await openIDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(snapshot, IDB_RECORD_KEY);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function loadFromIndexedDB(): Promise<CRMDataSnapshot | null> {
  const db = await openIDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_RECORD_KEY);
      req.onsuccess = () => resolve((req.result as CRMDataSnapshot) ?? null);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function loadFromLocalStorage(): CRMDataSnapshot | null {
  try {
    const raw = window.localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CRMDataSnapshot;
    if (!parsed || !Array.isArray(parsed.deals) || !Array.isArray(parsed.contacts)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveWorkspaceSnapshot(snapshot: CRMDataSnapshot): {
  localStorageSaved: boolean;
  indexedDbMirrorStarted: boolean;
} {
  let localStorageSaved = false;
  try {
    window.localStorage.setItem(LS_KEY, JSON.stringify(snapshot));
    localStorageSaved = true;
  } catch {
    localStorageSaved = false;
  }

  void saveToIndexedDB(snapshot);
  return { localStorageSaved, indexedDbMirrorStarted: true };
}

export function clearWorkspaceStorage(): void {
  try {
    window.localStorage.removeItem(LS_KEY);
  } catch {
    // ignore
  }
  void openIDB().then((db) => {
    if (!db) return;
    try {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).delete(IDB_RECORD_KEY);
    } catch {
      // ignore
    }
  });
}
