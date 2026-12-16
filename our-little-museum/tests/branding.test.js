// The site's name stays the same everywhere; each museum has its own title and subtitle.
import test, { before, after } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync, existsSync, readdirSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer } from '../server/index.js'

const root = join(import.meta.dirname, '..')
const read = (file) => readFileSync(join(root, file), 'utf8')
const BRAND = 'SEN UCHUN MUZEY'

let server, base, dir
before(async () => {
  dir = mkdtempSync(join(tmpdir(), 'brand-'))
  server = createServer({ dataDir: join(dir, 'data'), distDir: join(dir, 'dist') })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${server.address().port}`
})
after(() => {
  server.close()
  rmSync(dir, { recursive: true, force: true })
})
const call = (path, { method = 'GET', key, body } = {}) =>
  fetch(base + path, {
    method,
    headers: { ...(key ? { Authorization: `Bearer ${key}` } : {}), ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined
  })

test('brand: the page title, meta tags and manifest all say the site name', () => {
  const html = read('index.html')
  assert.match(html, /<title>SEN UCHUN MUZEY<\/title>/)
  for (const name of ['title', 'application-name', 'apple-mobile-web-app-title']) {
    assert.ok(html.includes(`<meta name="${name}" content="${BRAND}"`), name)
  }
  assert.ok(html.includes(`property="og:site_name" content="${BRAND}"`))
  const manifest = JSON.parse(read('public/manifest.webmanifest'))
  assert.equal(manifest.name, BRAND)
  assert.equal(manifest.short_name, BRAND)
  for (const icon of manifest.icons) assert.ok(existsSync(join(root, 'public', icon.src)), icon.src)
  assert.ok(existsSync(join(root, 'public/apple-touch-icon.png')))
})

test('brand: no GitHub name or old title anywhere the visitor can see', () => {
  const files = []
  const walk = (folder) => {
    for (const entry of readdirSync(join(root, folder))) {
      const path = `${folder}/${entry}`
      if (statSync(join(root, path)).isDirectory()) walk(path)
      else if (/\.(vue|js|json|html|webmanifest|svg)$/.test(entry)) files.push(path)
    }
  }
  walk('src')
  walk('public')
  files.push('index.html')
  for (const file of files) {
    const text = read(file)
    assert.ok(!/javoxir|github\.io|Our Little Museum/i.test(text), `${file} shows a wrong name`)
  }
})

test('brand: every museum has its own title and subtitle; the site name never changes', async () => {
  const a = await (await call('/api/museums', { method: 'POST', body: { name: 'Bahor', subtitle: 'Birinchi kun' } })).json()
  const b = await (await call('/api/museums', { method: 'POST', body: { name: 'Kuz', subtitle: 'Oxirgi barg' } })).json()
  const c = await (await call('/api/museums', { method: 'POST', body: { name: 'Yoz' } })).json()
  assert.equal(a.museum.name, 'Bahor')
  assert.equal(a.museum.welcome.subtitle, 'Birinchi kun')
  assert.equal(b.museum.welcome.subtitle, 'Oxirgi barg')
  assert.equal(c.museum.welcome.subtitle, undefined)
  // seen by a stranger, from the server again
  const seen = await (await call(`/api/museums/${a.museum.code}`)).json()
  assert.equal(seen.museum.welcome.subtitle, 'Birinchi kun')
  assert.equal(seen.museum.name, 'Bahor')
})

test('brand: only the author changes the title and subtitle, and they stay within limits', async () => {
  const m = await (await call('/api/museums', { method: 'POST', body: { name: 'Bahor', subtitle: 'Birinchi' } })).json()
  const other = await (await call('/api/museums', { method: 'POST', body: { name: 'Boshqa', subtitle: 'Mening' } })).json()
  const patch = (key, body) => call(`/api/museums/${m.museum.code}`, { method: 'PATCH', key, body })
  assert.equal((await patch(undefined, { welcome: { subtitle: 'Hack' } })).status, 403)
  assert.equal((await patch(other.ownerKey, { name: 'Hack' })).status, 403)
  const ok = await patch(m.ownerKey, { name: 'Yangi nom', welcome: { subtitle: 'x'.repeat(200) } })
  assert.equal(ok.status, 200)
  const view = await (await call(`/api/museums/${m.museum.code}`)).json()
  assert.equal(view.museum.name, 'Yangi nom')
  assert.equal(view.museum.welcome.subtitle.length, 60)
  const untouched = await (await call(`/api/museums/${other.museum.code}`)).json()
  assert.equal(untouched.museum.name, 'Boshqa')
  assert.equal(untouched.museum.welcome.subtitle, 'Mening')
})
