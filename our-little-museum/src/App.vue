<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import MuseumScene from './components/MuseumScene.vue'
import VirtualJoystick from './components/VirtualJoystick.vue'
import MusicPlayer from './components/MusicPlayer.vue'
import WelcomeScreen from './components/WelcomeScreen.vue'
import MemoryCard from './components/MemoryCard.vue'
import GalleryManager from './components/GalleryManager.vue'
import PictureViewer from './components/PictureViewer.vue'
import { useMusic } from './composables/useMusic.js'
import { useKeyboard } from './composables/useKeyboard.js'
import { useGallery } from './composables/useGallery.js'
import { useBackButton } from './composables/useBackButton.js'
import { ALLOW_EDITING, INTRO_MS } from './data/settings.js'

const phase = ref('welcome') // welcome → entering → inside
const ready = ref(false)
const scene = ref(null)
const nearSlot = ref(-1)
const managing = ref(false)
const editId = ref(null)
const viewId = ref(null)
const music = useMusic()
const gallery = useGallery()
const { welcome, pictures } = gallery
const nearby = computed(() => pictures.value.find((p) => p.slot === nearSlot.value) ?? null)

// Read every frame by the 3D loop, so deliberately not reactive.
let stick = { x: 0, y: 0 }
let keys = { x: 0, y: 0 }
let introTimer = null
const panelOpen = () => managing.value || viewId.value !== null
const walking = () => phase.value === 'inside' && !panelOpen()
const getInput = () => {
  if (!walking()) return { x: 0, y: 0 }
  return stick.x || stick.y ? stick : keys
}
useKeyboard((value) => (keys = value), walking)
useBackButton(panelOpen, () => {
  managing.value = false
  viewId.value = null
})

function enter() {
  music.play() // inside the tap; if still blocked, a Start Music button appears
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const duration = calm ? 0 : INTRO_MS
  phase.value = 'entering'
  scene.value.enter(duration)
  introTimer = setTimeout(() => (phase.value = 'inside'), duration)
}

function openManager(id = null) {
  viewId.value = null
  editId.value = id
  stick = { x: 0, y: 0 }
  managing.value = true
}

function openViewer(id) {
  stick = { x: 0, y: 0 }
  viewId.value = id
}

onMounted(async () => {
  await Promise.all([music.init(), gallery.load()])
  ready.value = true
})
onBeforeUnmount(() => {
  clearTimeout(introTimer)
})
</script>

<template>
  <main class="app">
    <MuseumScene
      ref="scene"
      :pictures="pictures"
      :get-input="getInput"
      :paused="panelOpen()"
      @near="nearSlot = $event"
    />

    <Transition name="fade">
      <div v-if="phase === 'inside'" class="hud">
        <header class="title">
          <h1>Our Little Museum</h1>
          <p class="hint touch">Yurish: joystik · Qarash: suring · Yaqinlashtirish: ikki barmoq</p>
          <p class="hint mouse">
            Yurish: WASD yoki strelkalar · Qarash: sichqoncha bilan suring · Masshtab: g'ildirak
          </p>
        </header>
        <button v-if="ALLOW_EDITING" class="edit" aria-label="Suratlarni boshqarish" @click="openManager()">
          ✎
        </button>
        <MusicPlayer
          :music="music.state"
          @play="music.play()"
          @pause="music.pause()"
          @volume="music.setVolume($event)"
          @replace="music.replace($event)"
          @restore="music.restoreDefault()"
        />
        <VirtualJoystick @move="stick = $event" />
        <MemoryCard
          :memory="nearby"
          :editable="ALLOW_EDITING"
          @view="openViewer"
          @edit="openManager"
        />
      </div>
    </Transition>

    <Transition name="bars">
      <div v-if="phase === 'entering'" class="letterbox" aria-hidden="true"><i></i><i></i></div>
    </Transition>

    <Transition name="cinema">
      <WelcomeScreen v-if="phase === 'welcome'" :welcome="welcome" :ready="ready" @enter="enter" />
    </Transition>

    <PictureViewer
      v-if="viewId"
      :pictures="pictures"
      :start-id="viewId"
      :editable="ALLOW_EDITING"
      @close="viewId = null"
      @edit="openManager"
    />

    <GalleryManager
      v-if="managing"
      :gallery="gallery"
      :pictures="pictures"
      :welcome="welcome"
      :start-id="editId"
      @close="managing = false"
    />
  </main>
</template>
