const CACHE_NAME = 'mailu-moda-v1'
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/css/styles.css',
  '/js/config.js',
  '/js/utils.js',
  '/js/layout.js',
  '/js/dashboard.js',
  '/pages/productos.html',
  '/js/productos.js',
  '/pages/stock.html',
  '/js/stock.js',
  '/pages/ventas.html',
  '/js/ventas.js',
  '/pages/cuotas.html',
  '/js/cuotas.js',
  '/pages/gastos.html',
  '/js/gastos.js',
  '/pages/calculadora.html',
  '/js/calculadora.js',
  '/pages/configuracion.html',
  '/js/configuracion.js'
]

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => cache.addAll(STATIC_ASSETS)).catch(() => {})
  )
  self.skipWaiting()
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)))
    )
  )
  self.clients.claim()
})

self.addEventListener('fetch', event => {
  // Network first para Supabase, cache first para assets locales
  if (event.request.url.includes('supabase.co')) {
    event.respondWith(
      fetch(event.request).catch(() => caches.match(event.request))
    )
  } else {
    event.respondWith(
      caches.match(event.request).then(cached => cached || fetch(event.request))
    )
  }
})
