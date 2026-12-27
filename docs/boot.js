/* FYNX in the browser: keeps the program and the documents on this computer. Used by the opening page and by the program itself.
   Program files: Cache Storage, named by their content. Documents and settings: IndexedDB. Nothing here sends anything out. */
window.FynxWeb = (() => {
  const base = new URL('./', document.currentScript.src).href
  const second = 'https://raw.githubusercontent.com/hvac7555-code/fynx-updates/main/docs/' // the publisher's other address, with the same files
  let dbp
  const db = () => dbp ||= new Promise((ok, no) => {
    const r = indexedDB.open('fynx', 1)
    r.onupgradeneeded = () => { for (const s of ['kv', 'files', 'sizes']) r.result.createObjectStore(s) }
    r.onsuccess = () => ok(r.result)
    r.onerror = () => no(r.error)
  })
  const get = async k => { const d = await db(); return new Promise((ok, no) => { const r = d.transaction('kv').objectStore('kv').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) }) }
  const write = async (stores, f) => { const d = await db(); return new Promise((ok, no) => { const x = d.transaction(stores, 'readwrite', { durability: 'strict' }); x.oncomplete = () => ok(); x.onabort = x.onerror = () => no(x.error || new Error('storage')); f(x) }) }
  const set = (k, v) => write(['kv'], x => v === undefined ? x.objectStore('kv').delete(k) : x.objectStore('kv').put(v, k))

  // ---------------------------------------------------------------- documents
  async function list() {
    const d = await db()
    return new Promise((ok, no) => {
      const o = {}, r = d.transaction('sizes').objectStore('sizes').openCursor()
      r.onsuccess = () => { const c = r.result; if (c) { o[c.key] = c.value; c.continue() } else ok(JSON.stringify(o)) }
      r.onerror = () => no(r.error)
    })
  }
  /** One change of the library: everything in it is stored, or nothing. */
  const apply = ch => write(['files', 'sizes'], x => {
    const f = x.objectStore('files'), s = x.objectStore('sizes')
    const keep = (p, b) => { f.put(b, p); s.put(b.byteLength, p) }
    for (const [k, p, d] of ch) {
      if (k === 'put') keep(p, d.slice().buffer)
      else if (k === 'del') { f.delete(p); s.delete(p) }
      else {
        const r = f.get(p)
        r.onsuccess = () => { // only the changed parts of the library index
          const v = new DataView(d.buffer, d.byteOffset, d.byteLength), size = Number(v.getBigUint64(0)), out = new Uint8Array(size), old = new Uint8Array(r.result || 0)
          out.set(old.subarray(0, Math.min(size, old.length)))
          for (let n = v.getUint32(8), at = 12; n-- > 0;) { const to = Number(v.getBigUint64(at)), len = v.getUint32(at + 8); out.set(d.subarray(at + 12, at + 12 + len), to); at += 12 + len }
          keep(p, out.buffer)
        }
      }
    }
  })
  const flag = id => set('flag:' + id, 1)

  // ---------------------------------------------------------------- the program
  const newer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 4; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false }
  async function latest() {
    let why
    for (const at of [base, second]) { // a guarded network may answer with a page of its own in place of the list
      try {
        const r = await fetch(at + 'version.json', { cache: 'no-store' })
        if (!r.ok) throw new Error('HTTP ' + r.status)
        const m = await r.json()
        if (!m.version || !m.files) throw new Error('no list')
        return m
      } catch (e) { why ||= e }
    }
    throw why
  }
  /** Fetches what is not here yet and checks every file before keeping it. */
  async function load(m, progress = () => { }) {
    const c = await caches.open('fynx'), all = [...new Map(Object.values(m.files).map(f => [f[0], f])).values()], need = []
    for (const f of all) if (!await c.match(base + 'f/' + f[0])) need.push(f)
    const total = need.reduce((a, f) => a + f[1], 0) || 1
    let got = 0
    const mine = new Map() // what each file has added to the count, taken back when it is asked for again
    const one = async (f, at0) => {
      const [name, size] = f
      const r = await fetch(at0 + 'f/' + name, { cache: 'no-store' })
      if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { wait: r.status === 403 || r.status === 429 ? Math.min(60, +r.headers.get('retry-after') || 30) * 1000 : 0 })
      const b = new Uint8Array(size), rd = r.body.getReader()
      let at = 0
      for (; ;) {
        const { value, done } = await rd.read()
        if (done) break
        if (at + value.length > size) throw new Error('damaged: ' + name)
        b.set(value, at); at += value.length; got += value.length; mine.set(f, at); progress(got / total, total)
      }
      const h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join('')
      if (at !== size || !name.startsWith(h.slice(0, 32))) throw new Error('damaged: ' + name)
      await c.put(base + 'f/' + name, new Response(b))
    }
    const sure = async f => { // a busy or guarded network may turn one file away for a moment
      for (let n = 0; ; n++) {
        try { return await one(f, n % 2 ? second : base) } catch (e) {
          got -= mine.get(f) || 0; mine.set(f, 0)
          if (n === 6 || e.name === 'QuotaExceededError') throw e
          await new Promise(k => setTimeout(k, e.wait && n > 2 ? e.wait : 700 * 2 ** n)) // the site may ask for a pause
        }
      }
    }
    await Promise.all([0, 1, 2, 3].map(async () => { while (need.length) await sure(need.shift()) }))
  }
  /** Removes files that no kept version uses. */
  async function tidy() {
    const keep = new Set()
    for (const k of ['current', 'ready']) for (const f of Object.values((await get(k))?.files || {})) keep.add(base + 'f/' + f[0])
    const c = await caches.open('fynx')
    if (keep.size) for (const r of await c.keys()) if (!keep.has(r.url)) await c.delete(r)
    await write(['kv'], x => x.objectStore('kv').delete(IDBKeyRange.bound('flag:', 'flag;')))
  }
  const swap = async () => { const r = await get('ready'); if (r) await write(['kv'], x => { x.objectStore('kv').put(r, 'current'); x.objectStore('kv').delete('ready') }) }
  async function update(cmd, arg) {
    const state = async more => { const c = await get('current'), r = await get('ready'), s = await get('update') || {}; return { version: c.version, feed: base, auto: s.auto !== false, checked: s.checked || null, ready: r?.version || null, restart: true, ...more } }
    const note = async o => set('update', { ...(await get('update') || {}), ...o })
    try {
      if (cmd === 'set') { const a = JSON.parse(arg); if ('auto' in a) await note({ auto: !!a.auto }) }
      if (cmd === 'check' || cmd === 'download') {
        const m = await latest(), c = await get('current'), is = newer(m.version, c.version) ? 'available' : 'current'
        await note({ checked: Date.now() / 1000 })
        if (cmd === 'check') {
          const have = new Set(Object.values(c.files).map(f => f[0])), size = Object.values(m.files).filter(f => !have.has(f[0])).reduce((a, f) => a + f[1], 0)
          return [200, { state: is, version: m.version, notes: m.notes || {}, size, installers: {} }]
        }
        if (is === 'available') { await load(m); await set('ready', m) }
        return [200, await state({ state: is })]
      }
      return [200, await state()]
    } catch (e) { return [400, { code: 'update_offline', message: 'The update address could not be reached. Check the connection and the address.' }] }
  }
  /** Fetches the program again. Documents are kept. */
  const again = async () => { await write(['kv'], x => { x.objectStore('kv').delete('current'); x.objectStore('kv').delete('ready') }); await caches.delete('fynx'); location.reload() }

  // ---------------------------------------------------------------- one window at a time: two would overwrite each other's changes
  function own(take, lost) {
    return new Promise(ok => {
      const c = new AbortController(), t = take ? 0 : setTimeout(() => c.abort(), 1500)
      let mine = false
      navigator.locks.request('fynx', take ? { steal: true } : { signal: c.signal }, () => { clearTimeout(t); mine = true; setTimeout(() => ok(true), take ? 600 : 0); return new Promise(() => { }) }).catch(() => mine ? lost() : ok(false))
    })
  }
  const web = { base, get, set, list, apply, flag, latest, load, tidy, swap, update, again, own, install: null, files: [], got: null }
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); web.install = e; dispatchEvent(new Event('fynx-install')) })
  addEventListener('appinstalled', () => { web.install = null; dispatchEvent(new Event('fynx-install')) })
  window.launchQueue?.setConsumer(async p => { for (const h of p.files || []) web.files.push(await h.getFile()); web.got?.() }) // "Open with FYNX"
  return web
})()
