/* Answers for the program from this computer, so it opens without the internet. Works only for pages under its own folder. */
const scope = new URL(self.registration.scope), TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', wasm: 'application/wasm', json: 'application/json', txt: 'text/plain; charset=utf-8', woff2: 'font/woff2', zip: 'application/zip', png: 'image/png' }
const CSP = "default-src 'self'; script-src 'self' blob: 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; font-src 'self' data: blob:; worker-src 'self' blob:; connect-src 'self' blob: data: https://raw.githubusercontent.com; frame-src 'self' blob:; manifest-src 'self'; object-src 'none'; base-uri 'none'"
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))

let dbp
const db = () => dbp ||= new Promise((ok, no) => {
  const r = indexedDB.open('fynx', 1)
  r.onupgradeneeded = () => { for (const s of ['kv', 'files', 'sizes']) r.result.createObjectStore(s) }
  r.onsuccess = () => { r.result.onclose = () => { dbp = null }; ok(r.result) }
  r.onerror = () => { dbp = null; no(r.error) }
})
const get = async (store, k) => { const d = await db(); return new Promise((ok, no) => { const r = d.transaction(store).objectStore(store).get(k); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) }) }

async function answer(req, p) {
  if (p.startsWith('_store/')) { const b = await get('files', decodeURIComponent(p.slice(7))); return b ? new Response(b) : new Response(null, { status: 404 }) }
  if (p.startsWith('_flag/')) return new Response(await get('kv', 'flag:' + p.slice(6)) ? '1' : '0')
  const m = await get('kv', 'current'), page = p === '' || p === 'index.html', f = m?.files[page ? 'index.html' : decodeURIComponent(p)]
  if (!f) return fetch(req)
  const at = scope.href + 'f/' + f[0], r = await (await caches.open('fynx')).match(at) || await fetch(at)
  if (!r.ok) return fetch(req)
  const headers = { 'content-type': TYPES[(page ? 'index.html' : p).split('.').pop()] || 'application/octet-stream' }
  if (page) headers['content-security-policy'] = CSP
  return new Response(r.body, { headers })
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (u.origin !== scope.origin || e.request.method !== 'GET') return
  const p = u.pathname.startsWith(scope.pathname) ? u.pathname.slice(scope.pathname.length) : u.pathname.slice(1) // the program asks for /name
  if (p.startsWith('f/') || ['sw.js', 'version.json', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'].includes(p)) return
  e.respondWith(answer(e.request, p))
})
