# Our Little Museum

A mobile-first 3D memory museum: Vue 3, Vite and Three.js. No backend, no external assets.

## Run

1. Install [Node.js](https://nodejs.org) 20 or newer.
2. Unzip the project and open a terminal in the `our-little-museum` folder.
3. Copy your `asta-sekin.mp3` into `public/`.
4. Run:

       npm install     # once, needs internet
       npm run dev

5. On this computer open http://localhost:5173. On an Android phone connected to the same Wi-Fi,
   open the "Network" address printed in the terminal (allow Node.js through the firewall if asked).

Other commands: `npm test`, `npm run build` (static files in `dist/`), `npm run preview`.
`dist/index.html` must be served, not opened as a file.

Pictures, quotes and music are stored per address, so those added at `localhost` are not visible
at the Network address, and the other way round.

## Controls

| | Walk | Look | Zoom |
|---|---|---|---|
| Phone | floating joystick (touch anywhere lower-left) | drag | pinch |
| Computer | WASD / arrows | mouse drag | wheel |

## Make it yours

- **Pictures:** tap ✎ inside the museum, then "Surat qo'shish". Choose a JPG, PNG or WEBP, preview it,
  set the title, quote, frame style, wall and place. Edit, replace and delete from the same screen.
- **Storage:** pictures are resized (long side 1600px) and kept in IndexedDB on that device only.
  Clearing browser data removes them; some browsers (notably Safari) may also clear data of sites
  not opened for a while. Keep a backup with "Faylga saqlash".
- **Publishing:** replace `src/data/content.json` with the saved file (photos are inside it) and rebuild.
- **Hide the manager from visitors:** set `ALLOW_EDITING = false` in `src/data/settings.js`.
  There is no backend, so this is not a password: it only hides the buttons.
- **Music:** copy your own `asta-sekin.mp3` (Sevara Nazarxon va Shohruh, "Asta-sekin") into `public/`.
  It is not included. It starts on "Muzeyga kirish"; if the browser blocks it, a "Musiqani boshlash"
  button appears. Visitors can pick another MP3 or WAV, which is remembered in that browser only.
  Publishing a site with a copyrighted song needs permission from the rights holders.

## Structure

    src/
      App.vue                 screen layout and input wiring
      components/             MuseumScene, WelcomeScreen, GalleryManager, PictureForm, PictureViewer, VirtualJoystick, MusicPlayer, MemoryCard
      composables/            useGallery, useMusic, useKeyboard, useCameraGestures
      three/
        createMuseum.js       renderer, lights, game loop
        room.js, frames.js    hall, props, pictures (slots.js: wall positions)
        panda.js              panda model and animation
        merge.js, quality.js  draw-call merging, frame-rate governor
        motion.js, collision.js, config.js
        textures.js           canvas-painted textures
      data/content.json       starting texts and pictures
      data/settings.js        manager switch, intro length
      data/frameStyles.js     frame looks
      utils/                  IndexedDB, image resizing, gallery rules
      assets/fonts/           Lora (OFL)
    tests/
    public/

## Mobile performance

Static scenery and each panda joint are merged to cut draw calls, 120 Hz screens are halved to 60 fps, rendering
stops while a full-screen panel is open. If frames stay slow, quality steps down: resolution,
then shadow size, then shadows off (`src/three/quality.js`).

## Standart musiqa

Standart qoʻshiq faylini quyidagi joyga qoʻying:

```text
public/
└── music/
    └── asta-sekin.mp3
```

Ilova uni `/music/asta-sekin.mp3` manzilidan yuklaydi. Brauzerlar ovozni foydalanuvchi harakatidan oldin avtomatik ijro etishni bloklashi mumkin; bunday holatda muzeyga kirish tugmasi bosilganda musiqa boshlanadi.

