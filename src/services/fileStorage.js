const DB_NAME = "careernest-files-v1";
const STORE_NAME = "files";

function notifyFileChange(key) {
  window.dispatchEvent(new CustomEvent("careernest-file-change", { detail: { key } }));
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error("IndexedDB is unavailable in this browser."));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Unable to open browser file storage."));
  });
}

export async function putStoredFile(key, file) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(file, key);
    transaction.oncomplete = () => {
      database.close();
      notifyFileChange(key);
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error || new Error("Unable to save the file."));
    };
  });
}

export async function getStoredFile(key) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).get(key);
    request.onsuccess = () => {
      database.close();
      resolve(request.result || null);
    };
    request.onerror = () => {
      database.close();
      reject(request.error || new Error("Unable to read the stored file."));
    };
  });
}

export async function removeStoredFile(key) {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(key);
    transaction.oncomplete = () => {
      database.close();
      notifyFileChange(key);
      resolve();
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error || new Error("Unable to remove the stored file."));
    };
  });
}

