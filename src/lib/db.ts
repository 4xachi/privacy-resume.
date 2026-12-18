import { AISettings, JobApplication, Resume } from "../types";

const DB_NAME = "resumeforge_local_db";
const DB_VERSION = 2;

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("resumes")) {
        db.createObjectStore("resumes", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("settings")) {
        db.createObjectStore("settings", { keyPath: "key" });
      }
      if (!db.objectStoreNames.contains("templates")) {
        db.createObjectStore("templates", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("applications")) {
        db.createObjectStore("applications", { keyPath: "id" });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error);
    };
  });

  return dbPromise;
}

function runTx<T>(
  storeName: string,
  mode: IDBTransactionMode,
  op: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T> {
  return openDatabase().then(
    (db) =>
      new Promise<T>((resolve, reject) => {
        const tx = db.transaction(storeName, mode);
        const store = tx.objectStore(storeName);
        const req = op(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
        tx.onerror = () => reject(tx.error);
      })
  );
}

export async function getAllResumes(): Promise<Resume[]> {
  const res = await runTx<Resume[]>("resumes", "readonly", (s) => s.getAll());
  return res || [];
}

export async function getResume(id: string): Promise<Resume | null> {
  const res = await runTx<Resume | undefined>("resumes", "readonly", (s) => s.get(id));
  return res || null;
}

export async function saveResume(resume: Resume): Promise<void> {
  await runTx("resumes", "readwrite", (s) => s.put(resume));
}

export async function deleteResume(id: string): Promise<void> {
  await runTx("resumes", "readwrite", (s) => s.delete(id));
}

export async function getAllApplications(): Promise<JobApplication[]> {
  const res = await runTx<JobApplication[]>("applications", "readonly", (s) => s.getAll());
  return res || [];
}

export async function saveApplication(app: JobApplication): Promise<void> {
  await runTx("applications", "readwrite", (s) => s.put(app));
}

export async function deleteApplication(id: string): Promise<void> {
  await runTx("applications", "readwrite", (s) => s.delete(id));
}

export async function getSettings(): Promise<AISettings | null> {
  const res = await runTx<{ key: string; value: AISettings } | undefined>(
    "settings",
    "readonly",
    (s) => s.get("ai_settings")
  );
  return res ? res.value : null;
}

export async function saveSettings(settings: AISettings): Promise<void> {
  await runTx("settings", "readwrite", (s) => s.put({ key: "ai_settings", value: settings }));
}

export async function clearAllLocalData(): Promise<void> {
  const db = await openDatabase();
  const stores = ["resumes", "settings", "templates", "applications"].filter((n) =>
    db.objectStoreNames.contains(n)
  );
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(stores, "readwrite");
    for (const name of stores) {
      tx.objectStore(name).clear();
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  localStorage.clear();
}
