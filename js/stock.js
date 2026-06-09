// ─── Stock ────────────────────────────────────────────────────────────────────

let allStockData = []
let minStockVal  = 3

document.addEventListener('DOMContentLoaded', async () => {
  renderLayout('stock')
  minStockVal = await getMinStock()
  await loadStock()
})

async function loadStock() {
  const container = document.getElementById('stock-container')
  container.innerHTML = '<div class="loading"><div class="spinner"></div> Cargando...</div>'

  const { data, error } = await db
    .from('products')
    .select('id, name, category, product_variants(id, color, size, quantity)')
    .order('name')

  if (error) { showToast('Error al cargar stock', 'error'); return }

  allStockData = (data || []).filter(p => (p.product_variants || []).length > 0)
  renderStock(allStockData)
}

function filterStock() {
  const q    = document.getElementById('search-input').value.toLowerCase()
  const bajo = document.getElementById('toggle-bajo').checked

  let filtered = allStockData

  if (q) {
    filtered = filtered.filter(p => p.name.toLowerCase().includes(q) || (p.category || '').toLowerCase().includes(q))
  }

  if (bajo) {
    filtered = filtered
      .map(p => ({
        ...p,
        product_variants: p.product_variants.filter(v => v.quantity < minStockVal)
      }))
      .filter(p => p.product_variants.length > 0)
  }

  renderStock(filtered)
}

function renderStock(products) {
  const container = document.getElementById('stock-container')
  if (!products.length) {
    container.innerHTML = `<div class="empty-state"><div class="empty-state-icon">🗃️</div><p>Sin resultados</p></div>`
    return
  }

  container.innerHTML = products.map(p => {
    const variants     = p.product_variants || []
    const totalStock   = variants.reduce((s, v) => s + v.quantity, 0)
    const hasLow       = variants.some(v => v.quantity < minStockVal)

    // Group variants by color
    const byColor = {}
    variants.forEach(v => {
      if (!byColor[v.color]) byColor[v.color] = []
      byColor[v.color].push(v)
    })

    const colorRowsHTML = Object.entries(byColor).map(([color, vs]) => {
      const sizesHTML = vs.map(v => {
        const isLow = v.quantity < minStockVal
        const label = v.size ? `${v.size}: ${v.quantity}` : `${v.quantity} u.`
        return `<span class="stock-size-item ${isLow ? 'low' : ''}" title="${isLow ? '⚠ Stock bajo' : ''}">${label}</span>`
      }).join('')

      return `
        <div class="stock-color-row">
          <div class="stock-color-label">
            <span class="color-dot" style="background:${colorToHex(color)}"></span>
            ${color}
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <div class="stock-sizes">${sizesHTML}</div>
            <button class="btn btn-secondary btn-xs" style="margin-left:auto" onclick="openAjuste('${vs[0].id}','${p.name}','${color}',${vs[0].quantity})">
              ✏ Ajustar
            </button>
          </div>
        </div>`
    }).join('')

    return `
      <div class="accordion">
        <div class="accordion-header" onclick="toggleAccordion(this)">
          <span class="accordion-title">${hasLow ? '⚠ ' : ''}${p.name}</span>
          <span class="accordion-meta"><span class="badge ${hasLow ? 'badge-red' : 'badge-purple'}">${totalStock} u. totales</span></span>
          <span class="accordion-arrow">▼</span>
        </div>
        <div class="accordion-body">
          ${colorRowsHTML}
        </div>
      </div>`
  }).join('')
}

function toggleAccordion(header) {
  const body  = header.nextElementSibling
  const arrow = header.querySelector('.accordion-arrow')
  const isOpen = body.classList.contains('open')
  body.classList.toggle('open', !isOpen)
  arrow.classList.toggle('open', !isOpen)
}

// ─── Ajuste de stock ──────────────────────────────────────────────────────────

function openAjuste(variantId, productName, color, currentQty) {
  document.getElementById('ajuste-variant-id').value = variantId
  document.getElementById('ajuste-qty').value = currentQty
  document.getElementById('ajuste-descripcion').textContent =
    `Producto: ${productName} — Color: ${color}`
  openModal('modal-ajuste')
}

async function guardarAjuste() {
  const id  = document.getElementById('ajuste-variant-id').value
  const qty = parseInt(document.getElementById('ajuste-qty').value)
  if (isNaN(qty) || qty < 0) { showToast('Cantidad inválida', 'error'); return }

  const { error } = await db.from('product_variants').update({ quantity: qty }).eq('id', id)
  if (error) { showToast('Error al ajustar: ' + error.message, 'error'); return }

  showToast('Stock ajustado correctamente')
  closeModal('modal-ajuste')
  await loadStock()
}
