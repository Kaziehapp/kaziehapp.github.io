/* Keeps the page itself, so that Kazieh opens without internet. Cards are not here, they are in the browser's own store. */
const KEPT = 'kazieh-page-1', FILES = ['./', 'manifest.webmanifest', 'icons/192.png']
const page = new URL('./', location).pathname

self.addEventListener('install', e => { e.waitUntil(caches.open(KEPT).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'no-cache' })))).then(() => self.skipWaiting())) })
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('kazieh-page-') && k !== KEPT).map(k => caches.delete(k)))).then(() => self.clients.claim())) })

/** The newest page when the line is good, the kept one after three seconds or without a line. */
async function newest() {
  const cache = await caches.open(KEPT)
  const net = fetch(page, { cache: 'no-cache' }).then(async r => { if (r.ok && r.type === 'basic' && !r.redirected) await cache.put('./', r.clone()); return r })
  const late = new Promise(ok => setTimeout(ok, 3000)).then(() => cache.match('./'))
  const kept = () => cache.match('./').then(r => r ?? net)
  return (await Promise.race([net.then(r => (r.ok ? r : kept()), kept), late])) ?? net
}
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  // Google, and the pages about/, privacy/ and login/, go their own way.
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  if (e.request.mode === 'navigate') { if (u.pathname === page || u.pathname === page + 'index.html') { const answer = newest(); e.respondWith(answer); e.waitUntil(answer.catch(() => {})) } return }
  if (FILES.slice(1).some(f => u.pathname === page + f)) e.respondWith(caches.match(e.request).then(r => r ?? fetch(e.request)))
})

/** A tap on a reminder goes to its card, in a page that is open or in a new one. */
self.addEventListener('notificationclick', e => {
  e.notification.close()
  const id = e.notification.data?.id
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async l => {
    const c = l.find(c => new URL(c.url).pathname === page)
    if (!c) return self.clients.openWindow(page + (id ? '#card=' + encodeURIComponent(id) : ''))
    c.postMessage({ open: id })
    return c.focus()
  }))
})
