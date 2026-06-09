// ─── Productos ────────────────────────────────────────────────────────────────

let allProducts = []
let minStock = 3

document.addEventListener('DOMContentLoaded', async () => {
  renderLayout('productos')
  minStock = await getMinStock()
  await loadProductos()
})

async function loadProductos() {
  showLoading('productos-tbody')
  const { data, error } = await db
    .from('products')
    .select('*, product_variants(*)')
    .order('name')

  if (error) { showToast('Error al cargar productos', 'error'); return }

  allProducts = data || []
  populateFilters()
  renderTable(allProducts)
}

function populateFilters() {
  const rubros     = [...new Set(allProducts.map(p => p.category).filter(Boolean))].sort()
  const proveedores = [...new Set(allProducts.map(p => p.supplier).filter(Boolean))].sort()

  const rubroSel = document.getElementById('filter-rubro')
  rubroSel.innerHTML = '<option value="">Todos los rubros</option>' +
    rubros.map(r => `<option value="${r}">${r}</option>`).join('')

  const provSel = document.getElementById('filter-proveedor')
  provSel.innerHTML = '<option value="">Todos los proveedores</option>' +
    proveedores.map(p => `<option value="${p}">${p}</option>`).join('')

  // Datalists para el modal
  const dl = document.getElementById('rubros-list')
  if (dl) dl.innerHTML = rubros.map(r => `<option value="${r}">`).join('')
  const dlp = document.getElementById('proveedores-list')
  if (dlp) dlp.innerHTML = proveedores.map(p => `<option value="${p}">`).join('')
}

function filterTable() {
  const q    = document.getElementById('search-input').value.toLowerCase()
  const rub  = document.getElementById('filter-rubro').value
  const prov = document.getElementById('filter-proveedor').value

  const filtered = allProducts.filter(p => {
    const matchQ    = !q    || p.name.toLowerCase().includes(q) || (p.supplier || '').toLowerCase().includes(q)
    const matchRub  = !rub  || p.category === rub
    const matchProv = !prov || p.supplier === prov
    return matchQ && matchRub && matchProv
  })
  renderTable(filtered)
}

function renderTable(products) {
  const tbody = document.getElementById('productos-tbody')
  if (!products.length) {
    tbody.innerHTML = `<tr><td colspan="10"><div class="empty-state"><div class="empty-state-icon">📦</div><p>Sin productos</p></div></td></tr>`
    return
  }

  tbody.innerHTML = products.map(p => {
    const variants    = p.product_variants || []
    const stockTotal  = variants.reduce((s, v) => s + v.quantity, 0)
    const hasLowStock = variants.some(v => v.quantity < minStock)
    const gain        = Number(p.sale_price) - Number(p.list_price)

    // Colores: máximo 5 puntos, si hay más agregar "…"
    const allColors  = [...new Set(variants.map(v => v.color))]
    const visColors  = allColors.slice(0, 5)
    const extraColor = allColors.length > 5 ? `<span style="font-size:11px;color:var(--gris-suave);font-weight:600">+${allColors.length - 5}</span>` : ''
    const colorDots  = visColors.map(c =>
      `<span class="color-dot" title="${c}" style="background:${colorToHex(c)}"></span>`
    ).join('') + extraColor

    // Talles: máximo 6, si hay más agregar "…"
    const allSizes  = [...new Set(variants.map(v => v.size).filter(Boolean))]
    const visSizes  = allSizes.slice(0, 6)
    const extraSize = allSizes.length > 6 ? '…' : ''
    const sizesText = visSizes.length ? visSizes.join(', ') + extraSize : '—'

    return `<tr class="${hasLowStock ? 'row-low-stock' : ''}">
      <td><strong>${p.name}</strong></td>
      <td><span class="badge badge-purple">${p.category || '—'}</span></td>
      <td class="text-muted">${p.supplier || '—'}</td>
      <td><div class="color-dots" style="flex-wrap:nowrap">${colorDots || '—'}</div></td>
      <td class="text-muted" style="font-size:12px;max-width:120px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${allSizes.join(', ')}">${sizesText}</td>
      <td>${formatCurrency(p.list_price)}</td>
      <td><strong>${formatCurrency(p.sale_price)}</strong></td>
      <td class="${gain >= 0 ? 'text-success' : 'text-danger'}">${formatCurrency(gain)}</td>
      <td>
        <span class="${stockTotal < minStock ? 'text-danger' : ''}">
          ${stockTotal < minStock ? '⚠ ' : ''}${stockTotal} u.
        </span>
      </td>
      <td style="white-space:nowrap">
        <button class="btn btn-secondary btn-xs" onclick="openModalEditar('${p.id}')">✏ Editar</button>
        <button class="btn btn-danger btn-xs" onclick="eliminarProducto('${p.id}','${p.name.replace(/'/g,"\\'")}')">🗑</button>
      </td>
    </tr>`
  }).join('')
}

// ─── Modal Nuevo ──────────────────────────────────────────────────────────────

function openModalNuevo() {
  document.getElementById('modal-titulo').textContent = 'Nuevo producto'
  document.getElementById('prod-id').value = ''
  document.getElementById('prod-name').value = ''
  document.getElementById('prod-category').value = ''
  document.getElementById('prod-supplier').value = ''
  document.getElementById('prod-list-price').value = ''
  document.getElementById('prod-sale-price').value = ''
  document.getElementById('ganancia-preview').textContent = '$0'
  document.getElementById('variants-container').innerHTML = ''
  addVariantRow()
  openModal('modal-producto')
}

async function openModalEditar(id) {
  const prod = allProducts.find(p => p.id === id)
  if (!prod) return

  document.getElementById('modal-titulo').textContent = 'Editar producto'
  document.getElementById('prod-id').value = prod.id
  document.getElementById('prod-name').value = prod.name
  document.getElementById('prod-category').value = prod.category || ''
  document.getElementById('prod-supplier').value = prod.supplier || ''
  document.getElementById('prod-list-price').value = prod.list_price
  document.getElementById('prod-sale-price').value = prod.sale_price
  calcGanancia()

  const container = document.getElementById('variants-container')
  container.innerHTML = ''
  ;(prod.product_variants || []).forEach(v => addVariantRow(v))
  if (!(prod.product_variants || []).length) addVariantRow()

  openModal('modal-producto')
}

function calcGanancia() {
  const list = parseFloat(document.getElementById('prod-list-price').value) || 0
  const sale = parseFloat(document.getElementById('prod-sale-price').value) || 0
  const gain = sale - list
  const el = document.getElementById('ganancia-preview')
  el.textContent = formatCurrency(gain)
  el.style.color = gain >= 0 ? 'var(--morado-principal)' : 'var(--rojo)'
}

function addVariantRow(variant = null) {
  const container = document.getElementById('variants-container')
  const row = document.createElement('div')
  row.className = 'variant-row'
  row.innerHTML = `
    <input type="hidden" class="v-id" value="${variant?.id || ''}">
    <input type="text" class="form-control v-color" placeholder="Color" value="${variant?.color || ''}">
    <input type="text" class="form-control v-size"  placeholder="Talle (opcional)" value="${variant?.size || ''}">
    <input type="number" class="form-control v-qty" placeholder="Cant." value="${variant?.quantity ?? 0}" min="0" style="max-width:90px">
    <button type="button" class="variant-remove" onclick="this.parentElement.remove()" title="Quitar">✕</button>
  `
  container.appendChild(row)
}

async function guardarProducto() {
  const id        = document.getElementById('prod-id').value
  const name      = document.getElementById('prod-name').value.trim()
  const category  = document.getElementById('prod-category').value.trim()
  const supplier  = document.getElementById('prod-supplier').value.trim()
  const listPrice = parseFloat(document.getElementById('prod-list-price').value)
  const salePrice = parseFloat(document.getElementById('prod-sale-price').value)

  if (!name || isNaN(listPrice) || isNaN(salePrice)) {
    showToast('Completá nombre y precios', 'error'); return
  }

  const btn = document.getElementById('btn-guardar')
  btn.disabled = true; btn.textContent = 'Guardando...'

  try {
    let productId = id

    const productData = { name, category: category || null, supplier: supplier || null, list_price: listPrice, sale_price: salePrice }

    if (id) {
      const { error } = await db.from('products').update(productData).eq('id', id)
      if (error) throw error
    } else {
      const { data, error } = await db.from('products').insert(productData).select().single()
      if (error) throw error
      productId = data.id
    }

    // Variants: collect rows
    const rows = document.querySelectorAll('#variants-container .variant-row')
    for (const row of rows) {
      const vId    = row.querySelector('.v-id').value
      const color  = row.querySelector('.v-color').value.trim()
      const size   = row.querySelector('.v-size').value.trim() || null
      const qty    = parseInt(row.querySelector('.v-qty').value) || 0
      if (!color) continue

      if (vId) {
        await db.from('product_variants').update({ color, size, quantity: qty }).eq('id', vId)
      } else {
        await db.from('product_variants').insert({ product_id: productId, color, size, quantity: qty })
      }
    }

    showToast(id ? 'Producto actualizado' : 'Producto creado')
    closeModal('modal-producto')
    await loadProductos()
  } catch (e) {
    showToast('Error al guardar: ' + e.message, 'error')
  } finally {
    btn.disabled = false; btn.textContent = 'Guardar producto'
  }
}

// ─── Eliminar producto ────────────────────────────────────────────────────────

async function eliminarProducto(id, nombre) {
  if (!confirm(`¿Eliminar "${nombre}"?\n\nSe eliminarán también todas sus variantes de stock.\nSi el producto tiene ventas activas no podrá eliminarse.`)) return

  // Verificar si tiene ventas asociadas (via sale_items → product_variants)
  const { data: variants } = await db.from('product_variants').select('id').eq('product_id', id)
  const variantIds = (variants || []).map(v => v.id)

  if (variantIds.length > 0) {
    // Solo bloquear si hay ventas ACTIVAS (las canceladas no impiden borrar)
    const { data: activeSaleItems } = await db.from('sale_items')
      .select('sale_id, sales!inner(status)')
      .in('variant_id', variantIds)
      .eq('sales.status', 'active')

    if (activeSaleItems && activeSaleItems.length > 0) {
      showToast(`"${nombre}" tiene ventas activas y no puede eliminarse. Cancelá las ventas primero.`, 'error')
      return
    }

    // Limpiar sale_items de ventas ya canceladas antes de borrar
    await db.from('sale_items').delete().in('variant_id', variantIds)
  }

  const { error } = await db.from('products').delete().eq('id', id)
  if (error) {
    showToast('Error al eliminar: ' + error.message, 'error')
    return
  }

  showToast(`"${nombre}" eliminado correctamente`)
  await loadProductos()
}
