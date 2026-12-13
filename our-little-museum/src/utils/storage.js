// Small settings live in localStorage; music and pictures live in IndexedDB.
const DB = 'our-little-museum'
const FILES = 'files'
const PICTURES = 'pictures'

export function loadSetting(key, fallback) {
  try {
    const value = localStorage.getItem(`${DB}:${key}`)
    return value === null ? fallback : JSON.parse(value)
  } catch {
    return fallback
  }
}

export function saveSetting(key, value) {
  try {
    localStorage.setItem(`${DB}:${key}`, JSON.stringify(value))
  } catch {
    // Private browsing: the setting simply is not remembered.
  }
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(DB, 2)
    open.onupgradeneeded = () => {
      const db = open.result
      if (!db.objectStoreNames.contains(FILES)) db.createObjectStore(FILES)
      if (!db.objectStoreNames.contains(PICTURES)) db.createObjectStore(PICTURES, { keyPath: 'id' })
    }
    open.onblocked = () => reject(new Error('Close other tabs of the museum'))
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      open.result.onversionchange = () => open.result.close()
      resolve(open.result)
    }
  })
}

/** Runs `action` in one transaction: everything is written, or nothing is. */
async function withStore(name, mode, action) {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(name, mode)
    const request = action(tx.objectStore(name))
    tx.oncomplete = () => {
      db.close()
      resolve(request?.result)
    }
    tx.onerror = tx.onabort = () => {
      db.close()
      reject(tx.error)
    }
  })
}

export const loadFile = (key) => withStore(FILES, 'readonly', (store) => store.get(key))
export const saveFile = (key, value) => withStore(FILES, 'readwrite', (store) => store.put(value, key))
export const deleteFile = (key) => withStore(FILES, 'readwrite', (store) => store.delete(key))

export const loadRecords = () => withStore(PICTURES, 'readonly', (store) => store.getAll())

export const writeRecords = ({ put = [], remove = [], clear = false }) =>
  withStore(PICTURES, 'readwrite', (store) => {
    if (clear) store.clear()
    remove.forEach((id) => store.delete(id))
    put.forEach((record) => store.put(record))
  })
