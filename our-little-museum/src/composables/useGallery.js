import { ref, shallowRef, computed } from 'vue'
import defaults from '../data/content.json'
import { pickWelcome } from '../utils/content.js'
import { mergeGallery, planSave, planDelete, recordsFromFile } from '../utils/gallery.js'
import { blobToDataUrl, dataUrlToBlob } from '../utils/image.js'
import { loadSetting, saveSetting, loadRecords, writeRecords } from '../utils/storage.js'

const defaultIds = new Set(defaults.pictures.map((picture) => picture.id))

export function useGallery() {
  const records = shallowRef([])
  const welcomeEdits = ref(loadSetting('content', {}).welcome ?? {})
  const storageError = ref('')
  const urls = new Map() // Blob → object URL

  const urlFor = (blob) => {
    if (!urls.has(blob)) urls.set(blob, URL.createObjectURL(blob))
    return urls.get(blob)
  }
  function releaseUnused() {
    const used = new Set(records.value.flatMap((r) => [r.photo, r.thumb]))
    for (const [blob, url] of urls) {
      if (!used.has(blob)) {
        URL.revokeObjectURL(url)
        urls.delete(blob)
      }
    }
  }

  const welcome = computed(() => ({ ...defaults.welcome, ...welcomeEdits.value }))
  const pictures = computed(() =>
    mergeGallery(defaults.pictures, records.value).map((picture) => ({
      ...picture,
      src: picture.photo ? urlFor(picture.photo) : picture.image,
      thumbSrc: picture.thumb ? urlFor(picture.thumb) : picture.image
    }))
  )

  async function load() {
    try {
      records.value = await loadRecords()
      await migrateOldEdits()
    } catch (error) {
      console.error(error)
      storageError.value = "Qurilma xotirasi ochilmadi: o'zgarishlar saqlanmaydi."
    }
  }

  /** Picture texts edited in the previous version were kept in localStorage. */
  async function migrateOldEdits() {
    const old = loadSetting('content', {})
    if (!old.pictures) return
    const put = mergeGallery(defaults.pictures, records.value)
      .filter((p) => old.pictures[p.id] && !records.value.some((r) => r.id === p.id))
      .map((p) => planSave([p], { ...p, ...old.pictures[p.id] }, defaultIds).put[0])
    await commit({ put })
    saveSetting('content', { welcome: old.welcome })
  }

  /** The screen changes only after the database has accepted the change. */
  async function commit(changes) {
    try {
      await writeRecords(changes)
      records.value = await loadRecords()
    } catch (error) {
      console.error(error)
      throw new Error(
        error?.name === 'QuotaExceededError'
          ? "Qurilmada joy yetarli emas."
          : "Saqlab bo'lmadi. Brauzerning maxfiy rejimida emasligingizni tekshiring."
      )
    }
    releaseUnused()
  }

  async function savePicture(draft) {
    // Ask the browser not to clear the photos when space runs low.
    navigator.storage?.persist?.().catch(() => {})
    const id = draft.id ?? `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`
    await commit(planSave(pictures.value, { ...draft, id }, defaultIds))
  }

  const deletePicture = (id) => commit(planDelete(id, defaultIds))

  function updateWelcome(field, value) {
    welcomeEdits.value = { ...welcomeEdits.value, [field]: value }
    saveSetting('content', { welcome: welcomeEdits.value })
  }

  async function exportFile() {
    const list = await Promise.all(
      mergeGallery(defaults.pictures, records.value).map(async (p) => ({
        id: p.id, title: p.title, date: p.date, quote: p.quote,
        frame: p.frame, slot: p.slot, art: p.art, sample: p.sample,
        image: p.photo ? await blobToDataUrl(p.photo) : p.image
      }))
    )
    const blob = new Blob([JSON.stringify({ welcome: welcome.value, pictures: list })],
      { type: 'application/json' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'content.json'
    document.body.appendChild(link)
    link.click()
    link.remove()
    setTimeout(() => URL.revokeObjectURL(link.href), 10000)
  }

  async function importFile(file) {
    let data, put
    try {
      data = JSON.parse(await file.text())
      put = recordsFromFile(data, defaultIds, dataUrlToBlob)
    } catch {
      throw new Error("Bu muzey fayli emas. Hech narsa o'zgarmadi.")
    }
    await commit({ clear: true, put })
    welcomeEdits.value = pickWelcome(data.welcome)
    saveSetting('content', { welcome: welcomeEdits.value })
  }

  async function reset() {
    await commit({ clear: true })
    welcomeEdits.value = {}
    saveSetting('content', {})
  }

  return { welcome, pictures, storageError, load, savePicture, deletePicture, updateWelcome,
    exportFile, importFile, reset }
}
