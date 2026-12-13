// One music player for the whole app. It lives outside the components, so
// re-rendering, opening panels or remounting never restarts the song.
import { reactive } from 'vue'
import { loadSetting, saveSetting, loadFile, saveFile, deleteFile } from '../utils/storage.js'

const DEFAULT_TRACK = {
  url: `${import.meta.env.BASE_URL}music/asta-sekin.mp3`,
  title: 'Asta-sekin',
  artist: 'Sevara Nazarxon va Shohruh'
}
const TYPES = ['audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave']
const MAX_FILE = 100 * 1024 * 1024
export const ACCEPT = '.mp3,.wav,audio/mpeg,audio/wav'

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function createPlayer() {
  const state = reactive({
    playing: false,
    blocked: false, // the browser refused to start: offer a button
    missing: false, // the track file cannot be loaded
    volume: loadSetting('volume', 0.6),
    title: DEFAULT_TRACK.title,
    artist: DEFAULT_TRACK.artist,
    custom: false,
    error: ''
  })
  const audio = new Audio()
  audio.loop = true
  audio.preload = 'auto'
  let context = null
  let gain = null
  let objectUrl = null
  let wanted = false // the visitor wants music, even if the phone interrupted it
  let ready = null

  function markMissing() {
    state.playing = false
    state.blocked = false
    state.missing = true
    state.error = state.custom
      ? "Tanlangan faylni ijro etib bo'lmadi. Boshqa fayl tanlang."
      : 'asta-sekin.mp3 topilmadi. Uni public/music/ papkasiga qo\'ying yoki qurilmadan fayl tanlang.'
  }

  audio.addEventListener('playing', () => {
    Object.assign(state, { playing: true, blocked: false, missing: false, error: '' })
  })
  audio.addEventListener('pause', () => (state.playing = false))
  audio.addEventListener('error', markMissing)

  // Volume goes through Web Audio because iOS ignores audio.volume.
  function connect() {
    if (context) return
    const AudioContext = window.AudioContext || window.webkitAudioContext
    if (!AudioContext) return
    // Lets iPhones play even with the silent switch on.
    if (navigator.audioSession) navigator.audioSession.type = 'playback'
    context = new AudioContext()
    gain = context.createGain()
    gain.gain.value = state.volume
    context.createMediaElementSource(audio).connect(gain).connect(context.destination)
    context.onstatechange = () => {
      if (context.state !== 'running' && !audio.paused) audio.pause()
    }
  }

  /** Starts or resumes; never rewinds. Resolves to false if nothing plays. */
  async function play() {
    wanted = true
    try {
      connect()
      if (!context) audio.volume = state.volume
      if (audio.error) audio.load() // try again, the file may be there now
      // Both calls must happen before the first await to count as a user gesture.
      const resumed = context && context.state !== 'running' ? context.resume() : null
      const started = audio.play()
      started.catch(() => {}) // handled by the await below
      if (resumed) await Promise.race([resumed, wait(400)])
      if (context && context.state !== 'running') {
        audio.pause()
        state.blocked = true
        return false
      }
      await started
      return true
    } catch (error) {
      if (error?.name === 'NotAllowedError') state.blocked = true
      else if (error?.name === 'NotSupportedError') markMissing()
      return false
    }
  }

  function pause() {
    wanted = false
    state.blocked = false
    audio.pause()
  }

  function setVolume(value) {
    state.volume = value
    if (gain) gain.gain.value = value
    else audio.volume = value
    saveSetting('volume', value)
  }

  function useTrack(url, custom, name) {
    if (objectUrl) URL.revokeObjectURL(objectUrl)
    objectUrl = custom ? url : null
    audio.src = url
    Object.assign(state, {
      custom,
      title: custom ? name.replace(/\.(mp3|wav)$/i, '') : DEFAULT_TRACK.title,
      artist: custom ? 'Qurilmadagi fayl' : DEFAULT_TRACK.artist,
      missing: false,
      error: ''
    })
  }

  async function load() {
    let saved = null
    try {
      saved = await Promise.race([loadFile('music'), wait(1500)])
    } catch {
      // Storage unavailable: use the default track.
    }
    if (saved) useTrack(URL.createObjectURL(saved.blob), true, saved.name)
    else useTrack(DEFAULT_TRACK.url, false)
  }
  const init = () => (ready ??= load())

  function canPlay(url) {
    return new Promise((resolve) => {
      const probe = new Audio()
      probe.preload = 'metadata'
      probe.onloadedmetadata = () => resolve(true)
      probe.onerror = () => resolve(false)
      setTimeout(() => resolve(true), 4000)
      probe.src = url
    })
  }

  async function replace(file) {
    if (!TYPES.includes(file.type) && !/\.(mp3|wav)$/i.test(file.name)) {
      state.error = 'Faqat MP3 yoki WAV fayl tanlang.'
      return
    }
    if (file.size > MAX_FILE) {
      state.error = 'Fayl juda katta (100 MB dan oshmasin).'
      return
    }
    const url = URL.createObjectURL(file)
    if (!(await canPlay(url))) {
      URL.revokeObjectURL(url)
      state.error = "Bu faylni musiqa sifatida ijro etib bo'lmaydi."
      return
    }
    useTrack(url, true, file.name)
    await play()
    try {
      await saveFile('music', { blob: file, name: file.name })
    } catch {
      state.error = "Hozir ijro etilmoqda, ammo qurilmaga saqlab bo'lmadi."
    }
  }

  async function restoreDefault() {
    useTrack(DEFAULT_TRACK.url, false)
    try {
      await deleteFile('music')
    } catch {
      state.error = "Saqlangan faylni o'chirib bo'lmadi."
    }
    await play()
  }

  // Phones may stop sound in the background; carry on when the visitor returns.
  const onVisibility = () => {
    if (!document.hidden && wanted && audio.paused && !state.missing) play()
  }
  document.addEventListener('visibilitychange', onVisibility)

  function destroy() {
    document.removeEventListener('visibilitychange', onVisibility)
    audio.pause()
    if (objectUrl) URL.revokeObjectURL(objectUrl)
    context?.close()
  }

  return { state, init, play, pause, setVolume, replace, restoreDefault, destroy }
}

let player = null
export const useMusic = () => (player ??= createPlayer())

// During development, replace the player cleanly when this file is edited.
import.meta.hot?.dispose(() => player?.destroy())
