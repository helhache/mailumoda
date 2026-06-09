// ─── Calculadora de pedidos ───────────────────────────────────────────────────

let allProducts = []
let quantities  = {}

document.addEventListener('DOMContentLoaded', async () => {
  renderLayout('calculadora')
  await loadProducts()
})

async function loadProducts() {
  const { data, error } = await db
    .from('products')
    .select('id, name, category, list_price, supplier')
    .order('name')

  if (error) { showToast('Error al cargar productos', 'error'); return }
  allProducts = data || []
  populateProveedores()
  renderList(allProducts)
}

function populateProveedores() {
  const proveedores = [...new Set(allProducts.map(p => p.supplier).filter(Boolean))].sort()
  const sel = document.getElementById('calc-proveedor')
  sel.innerHTML = '<option value="">Todos los proveedores</option>' +
    proveedores.map(p => `<option value="${p}">${p}</option>`).join('')
}

function filterCalc() {
  const q    = document.getElementById('calc-search').value.toLowerCase()
  const prov = document.getElementById('calc-proveedor').value

  const filtered = allProducts.filter(p => {
    const matchQ    = !q    || p.name.toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q)
    const matchProv = !prov || p.supplier === prov
    return matchQ && matchProv
  })
  renderList(filtered)
}

function renderList(products) {
  const container = document.getElementById('calc-list')
  if (!products.length) {
    container.innerHTML = '<div class="empty-state" style="padding:32px 0"><p>Sin resultados</p></div>'
    return
  }

  container.innerHTML = products.map(p => `
    <div class="calc-item">
      <div class="calc-item-info">
        <div class="calc-item-name">${p.name}</div>
        <div class="calc-item-price">${p.category || ''} · Lista: ${formatCurrency(p.list_price)}</div>
      </div>
      <input
        type="number"
        class="calc-qty-input"
        id="qty-${p.id}"
        value="${quantities[p.id] || ''}"
        min="0"
        placeholder="0"
        oninput="updateQty('${p.id}', ${p.list_price}, this.value)"
      >
      <div class="calc-subtotal" id="sub-${p.id}">
        ${quantities[p.id] ? formatCurrency(quantities[p.id] * p.list_price) : '$0'}
      </div>
    </div>
  `).join('')
}

function updateQty(productId, listPrice, rawValue) {
  const qty = parseInt(rawValue) || 0
  if (qty > 0) {
    quantities[productId] = qty
  } else {
    delete quantities[productId]
  }

  const subEl = document.getElementById(`sub-${productId}`)
  if (subEl) subEl.textContent = qty > 0 ? formatCurrency(qty * listPrice) : '$0'

  updateSummary()
}

function updateSummary() {
  const summaryEl = document.getElementById('summary-items')
  const totalEl   = document.getElementById('calc-total')

  const lines = []
  let total = 0

  for (const [id, qty] of Object.entries(quantities)) {
    if (!qty) continue
    const prod = allProducts.find(p => p.id === id)
    if (!prod) continue
    const sub = qty * prod.list_price
    total += sub
    lines.push({ name: prod.name, qty, sub })
  }

  if (!lines.length) {
    summaryEl.innerHTML = '<p class="text-muted" style="font-size:13px;padding:8px 0">Ingresá cantidades para ver el resumen.</p>'
    totalEl.textContent = '$0'
    return
  }

  summaryEl.innerHTML = lines.map(l => `
    <div class="calc-summary-line">
      <span style="font-weight:600;color:var(--morado-oscuro)">${l.name} ×${l.qty}</span>
      <span style="font-weight:700;color:var(--morado-principal)">${formatCurrency(l.sub)}</span>
    </div>
  `).join('')

  totalEl.textContent = formatCurrency(total)
}

function resetAll() {
  quantities = {}
  document.querySelectorAll('.calc-qty-input').forEach(inp => inp.value = '')
  document.querySelectorAll('.calc-subtotal').forEach(el => el.textContent = '$0')
  updateSummary()
}
