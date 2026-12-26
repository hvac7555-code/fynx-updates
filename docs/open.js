/* The first visit: brings the program to this computer, then hands over to it. */
(async () => {
  const ar = navigator.language.startsWith('ar'), $ = id => document.getElementById(id), say = (e, a) => ar ? a : e
  document.documentElement.lang = ar ? 'ar' : 'en'
  document.documentElement.dir = ar ? 'rtl' : 'ltr'
  $('retry').textContent = say('Try again', 'إعادة المحاولة')
  $('retry').onclick = () => location.reload()
  const stop = (text, why) => { $('what').textContent = text; $('bar').hidden = true; $('note').textContent = ''; $('retry').hidden = false; if (why) { $('why').hidden = false; $('why').textContent = why } }
  if (!isSecureContext || !navigator.serviceWorker || !window.indexedDB || !window.caches || !navigator.locks || !window.WebAssembly) return stop(say('This browser cannot run FYNX, or it is in a private window. Open this page in an ordinary window of Chrome or Edge.', 'هذا المتصفح لا يستطيع تشغيل FYNX، أو أن النافذة خاصة. افتح الصفحة في نافذة عادية من Chrome أو Edge.'))
  $('what').textContent = say('Bringing FYNX to this browser…', 'يجري إحضار FYNX إلى هذا المتصفح…')
  try {
    await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
    await navigator.serviceWorker.ready
    if (!navigator.serviceWorker.controller) await Promise.race([new Promise(ok => navigator.serviceWorker.addEventListener('controllerchange', ok, { once: true })), new Promise((_, no) => setTimeout(() => no(new Error('service worker')), 15000))])
    const m = await FynxWeb.latest()
    await FynxWeb.load(m, (f, total) => { $('bar').value = f; $('note').textContent = say(`${Math.round(f * total / 1e6)} of ${Math.round(total / 1e6)} MB. Only the first time; afterwards FYNX opens without the internet.`, `${Math.round(f * total / 1e6)} من ${Math.round(total / 1e6)} م.ب. هذا لأول مرة فقط، وبعدها يفتح FYNX دون إنترنت.`) })
    await FynxWeb.set('current', m)
    location.reload()
  } catch (e) { stop(say('FYNX could not be downloaded. Check the connection. On a work computer, the network may not allow this site: ask your IT department.', 'تعذّر تنزيل FYNX. تحقق من الاتصال. وعلى كمبيوتر العمل قد لا تسمح الشبكة بهذا الموقع: اسأل قسم تقنية المعلومات.'), String(e?.message || e)) }
})()
