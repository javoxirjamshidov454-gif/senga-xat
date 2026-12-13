<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import PictureForm from './PictureForm.vue'
import { LIMITS } from '../utils/content.js'
import { slotName } from '../three/slots.js'
import { paintingUrl } from '../three/textures.js'

const props = defineProps({
  gallery: { type: Object, required: true }, // the useGallery() object
  pictures: { type: Array, required: true },
  welcome: { type: Object, required: true },
  startId: { type: String, default: null }
})
const emit = defineEmits(['close'])

const target = ref(props.startId) // null = list, 'new' = add, otherwise a picture id
const editing = computed(() => props.pictures.find((p) => p.id === target.value) ?? null)
const picker = ref(null)
const status = ref('')
const busy = ref(false)

const welcomeFields = [
  ['message', 'Salomlashuv matni'],
  ['quote', 'Asosiy iqtibos'],
  ['subquote', 'Qisqa iqtibos']
]
const thumbs = computed(() =>
  Object.fromEntries(props.pictures.map((p) => [p.id, p.thumbSrc ?? paintingUrl(p.art ?? 0)]))
)

async function run(action, success) {
  busy.value = true
  status.value = ''
  try {
    await action()
    status.value = success
  } catch (problem) {
    status.value = problem.message
  }
  busy.value = false
}

function destroy(picture) {
  if (window.confirm(`“${picture.title}” surati o'chirilsinmi?`)) {
    run(() => props.gallery.deletePicture(picture.id), "Surat o'chirildi.")
  }
}
function pickFile(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (file && window.confirm('Hozirgi muzey fayldagisi bilan almashtiriladi. Davom etilsinmi?')) {
    run(() => props.gallery.importFile(file), 'Fayldan yuklandi.')
  }
}
function reset() {
  if (window.confirm("Qo'shgan suratlaringiz va barcha o'zgarishlar o'chadi. Davom etilsinmi?")) {
    run(() => props.gallery.reset(), 'Asl holiga qaytarildi.')
  }
}
function onKey(event) {
  if (event.key !== 'Escape') return
  if (target.value) target.value = null
  else emit('close')
}

onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="manager" role="dialog" aria-label="Suratlarni boshqarish">
    <header>
      <h2>Suratlar</h2>
      <button @click="emit('close')">Yopish</button>
    </header>

    <div class="body">
      <p v-if="gallery.storageError.value" class="status" role="alert">
        {{ gallery.storageError.value }}
      </p>

      <PictureForm
        v-if="target"
        :key="target"
        :picture="editing"
        :pictures="pictures"
        :save="gallery.savePicture"
        :remove="gallery.deletePicture"
        @done="target = null"
      />

      <template v-else>
        <button class="primary wide" @click="target = 'new'">＋ Surat qo'shish</button>
        <p v-if="status" class="status" role="status">{{ status }}</p>

        <p v-if="!pictures.length">Muzeyda hozircha surat yo'q.</p>
        <ul>
          <li v-for="picture in pictures" :key="picture.id">
            <img :src="thumbs[picture.id]" alt="" />
            <div>
              <strong>{{ picture.title || 'Nomsiz' }}</strong>
              <small>{{ slotName(picture.slot) }}{{ picture.sample ? ' · namuna' : '' }}</small>
              <div class="actions">
                <button @click="target = picture.id">Tahrirlash</button>
                <button class="danger" :disabled="busy" @click="destroy(picture)">O'chirish</button>
              </div>
            </div>
          </li>
        </ul>

        <details>
          <summary>Kirish ekrani matnlari</summary>
          <label v-for="[field, label] in welcomeFields" :key="field">
            {{ label }}
            <textarea
              rows="3"
              :maxlength="LIMITS[field]"
              :value="welcome[field]"
              @input="gallery.updateWelcome(field, $event.target.value)"
            ></textarea>
          </label>
        </details>

        <details>
          <summary>Zaxira nusxa va ulashish</summary>
          <p class="note">
            Suratlar faqat shu qurilmaning brauzerida saqlanadi. Brauzer ma'lumotlari tozalansa,
            ular o'chadi, shuning uchun zaxira nusxa oling. Hamma ko'rishi uchun yuklab olingan
            faylni loyihadagi <code>src/data/content.json</code> o'rniga qo'ying.
          </p>
          <div class="actions">
            <button :disabled="busy" @click="run(gallery.exportFile, 'Fayl tayyorlandi.')">
              Faylga saqlash
            </button>
            <button :disabled="busy" @click="picker.click()">Fayldan yuklash</button>
            <button class="danger" :disabled="busy" @click="reset">Asl holiga qaytarish</button>
            <input ref="picker" type="file" accept=".json,application/json" hidden @change="pickFile" />
          </div>
        </details>
      </template>
    </div>
  </div>
</template>

<style scoped>
.manager {
  position: absolute;
  inset: 0;
  z-index: 20;
  overflow-y: auto;
  overscroll-behavior: contain;
  background: #16100d;
}
header {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: calc(12px + env(safe-area-inset-top)) 16px 12px;
  background: #1b1512;
  border-bottom: 1px solid rgba(232, 200, 140, 0.25);
}
h2 {
  margin: 0;
  font-size: 22px;
  font-weight: 400;
}
.body {
  max-width: 560px;
  margin: auto;
  padding: 16px 16px calc(40px + env(safe-area-inset-bottom));
}
.wide {
  width: 100%;
  min-height: 50px;
}
ul {
  margin: 16px 0;
  padding: 0;
  list-style: none;
}
li {
  display: flex;
  gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid rgba(232, 200, 140, 0.15);
}
li img {
  width: 76px;
  height: 76px;
  flex: none;
  object-fit: cover;
  border-radius: 8px;
}
li > div {
  flex: 1;
  min-width: 0;
}
strong {
  display: block;
  font-weight: 400;
  overflow-wrap: anywhere;
}
small {
  color: #d8b46a;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 8px;
}
details {
  margin-top: 14px;
}
summary {
  padding: 10px 0;
  cursor: pointer;
  color: #e8cf9c;
}
.note {
  font-size: 14px;
  line-height: 1.5;
  opacity: 0.8;
}
code {
  overflow-wrap: anywhere;
}
.status {
  color: #e8cf9c;
  font-size: 14px;
}
</style>
