// ─── Formateo ───────────────────────────────────────────────────────────────

function formatCurrency(amount) {
  if (amount === null || amount === undefined || isNaN(amount)) return '$0'
  return '$' + Number(amount).toLocaleString('es-AR', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  })
}

function formatDate(dateStr) {
  if (!dateStr) return '—'
  const parts = dateStr.split('-')
  if (parts.length !== 3) return dateStr
  return `${parts[2]}/${parts[1]}/${parts[0]}`
}

function todayISO() {
  return new Date().toISOString().split('T')[0]
}

function firstDayOfMonth() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`
}

function getInitials(name) {
  if (!name) return '??'
  return name.trim().split(/\s+/).map(w => w[0]).join('').toUpperCase().slice(0, 2)
}

// ─── Colores ─────────────────────────────────────────────────────────────────

const COLOR_MAP = {
  'negro': '#222222', 'blanco': '#f5f5f5', 'rojo': '#e53935', 'azul': '#1565c0',
  'verde': '#2e7d32', 'amarillo': '#f9a825', 'rosa': '#e91e8c', 'naranja': '#e64a19',
  'violeta': '#6a1b9a', 'lila': '#ab47bc', 'gris': '#9e9e9e', 'beige': '#d7ccc8',
  'celeste': '#0288d1', 'bordo': '#7b1f1f', 'nude': '#d4a888', 'marron': '#5d4037',
  'dorado': '#c9a84c', 'plateado': '#9e9e9e', 'coral': '#ff7043', 'turquesa': '#00897b',
  'salmon': '#ef9a9a', 'crema': '#f5f0e8', 'animal print': '#8d6e63', 'animal': '#8d6e63',
  'estampado': '#7B5EA7', 'multicolor': 'linear-gradient(135deg,#e53935,#2196f3,#4caf50)'
}

function colorToHex(colorName) {
  const lower = (colorName || '').toLowerCase().trim()
  if (COLOR_MAP[lower]) return COLOR_MAP[lower]
  // Try partial match
  for (const [key, val] of Object.entries(COLOR_MAP)) {
    if (lower.includes(key)) return val
  }
  // Generate deterministic color from string
  let hash = 0
  for (let i = 0; i < lower.length; i++) hash = lower.charCodeAt(i) + ((hash << 5) - hash)
  return '#' + ((hash >> 0) & 0xffffff).toString(16).padStart(6, '0')
}

// ─── Toast notifications ──────────────────────────────────────────────────────

function showToast(message, type = 'success', duration = 3500) {
  const container = document.getElementById('toast-container')
  if (!container) return
  const toast = document.createElement('div')
  const icons = { success: '✓', error: '✗', info: 'ℹ' }
  toast.className = `toast toast-${type}`
  toast.innerHTML = `<span>${icons[type] || '•'}</span> ${message}`
  container.appendChild(toast)
  setTimeout(() => {
    toast.classList.add('hiding')
    setTimeout(() => toast.remove(), 320)
  }, duration)
}

// ─── Loading helpers ──────────────────────────────────────────────────────────

function showLoading(containerId) {
  const el = document.getElementById(containerId)
  if (el) el.innerHTML = '<div class="loading"><div class="spinner"></div> Cargando...</div>'
}

function showEmpty(containerId, message = 'Sin datos', icon = '📭') {
  const el = document.getElementById(containerId)
  if (el) el.innerHTML = `<div class="empty-state"><div class="empty-state-icon">${icon}</div><p>${message}</p></div>`
}

// ─── Settings helpers ─────────────────────────────────────────────────────────

let _settingsCache = null

async function getSettings() {
  if (_settingsCache) return _settingsCache
  const { data } = await db.from('settings').select('*')
  _settingsCache = {}
  if (data) data.forEach(row => { _settingsCache[row.key] = row.value })
  return _settingsCache
}

async function getSetting(key, defaultVal = null) {
  const s = await getSettings()
  return s[key] !== undefined ? s[key] : defaultVal
}

async function getMinStock() {
  const val = await getSetting('min_stock', '3')
  return parseInt(val) || 3
}

async function getPaymentMethods() {
  const val = await getSetting('payment_methods', '["Efectivo","Transferencia","Mercado Pago"]')
  try { return JSON.parse(val) } catch { return ['Efectivo', 'Transferencia', 'Mercado Pago'] }
}

async function getExpenseCategories() {
  const val = await getSetting('expense_categories', '["Bolsas","Envíos","Cadete"]')
  try { return JSON.parse(val) } catch { return ['Bolsas', 'Envíos', 'Cadete'] }
}

function invalidateSettingsCache() {
  _settingsCache = null
}

// ─── DOM helpers ──────────────────────────────────────────────────────────────

function qs(selector, parent = document) {
  return parent.querySelector(selector)
}

function openModal(id) {
  const el = document.getElementById(id)
  if (el) el.classList.add('active')
}

function closeModal(id) {
  const el = document.getElementById(id)
  if (el) el.classList.remove('active')
}

// Close modal on overlay click
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-overlay')) {
    e.target.classList.remove('active')
  }
})

// Close modal with × button
document.addEventListener('click', e => {
  if (e.target.classList.contains('modal-close')) {
    e.target.closest('.modal-overlay').classList.remove('active')
  }
})
