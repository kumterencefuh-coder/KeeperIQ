import type { Assessment, Profile } from '../analysis/types'

/**
 * Local-first storage in IndexedDB: assessments, the goalkeeper profile and the
 * original videos stay on the player's own device until they choose to publish.
 */
const DB_NAME = 'keeperiq'
const DB_VERSION = 1

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains('assessments')) db.createObjectStore('assessments', { keyPath: 'id' })
      if (!db.objectStoreNames.contains('videos')) db.createObjectStore('videos')
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  return new Promise<T>((resolve, reject) => {
    const t = db.transaction(store, mode)
    const req = fn(t.objectStore(store))
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

export const db = {
  listAssessments: async (): Promise<Assessment[]> =>
    (await tx<Assessment[]>('assessments', 'readonly', (s) => s.getAll())).sort((a, b) => b.createdAt - a.createdAt),
  getAssessment: (id: string) => tx<Assessment | undefined>('assessments', 'readonly', (s) => s.get(id)),
  saveAssessment: (a: Assessment) => tx('assessments', 'readwrite', (s) => s.put(a)),
  deleteAssessment: async (id: string) => {
    await tx('assessments', 'readwrite', (s) => s.delete(id))
    await tx('videos', 'readwrite', (s) => s.delete(id))
  },
  saveVideo: (id: string, blob: Blob) => tx('videos', 'readwrite', (s) => s.put(blob, id)),
  getVideo: (id: string) => tx<Blob | undefined>('videos', 'readonly', (s) => s.get(id)),
  getProfile: () => tx<Profile | undefined>('kv', 'readonly', (s) => s.get('profile')),
  saveProfile: (p: Profile) => tx('kv', 'readwrite', (s) => s.put(p, 'profile')),
}

export const emptyProfile: Profile = {
  name: '', dateOfBirth: '', country: '', city: '', club: '', heightCm: null,
  dominantHand: '', preferredFoot: '', bio: '', email: '', phone: '', discoverable: false,
}

export const newId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)
