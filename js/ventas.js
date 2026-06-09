// ─── Ventas ───────────────────────────────────────────────────────────────────

let allVentas   = []
let allVariants = []

document.addEventListener('DOMContentLoaded', async () => {
  renderLayout('ventas')
  document.getElementById('filter-from').value = firstDayOfMonth()
  document.getElementById('filter-to').value   = todayISO()
  await loadVariants()
  await loadVentas()
  loadCuotasSemana()
})

async function loadVariants() {
  const { data } = await db
    .from('product_variants')
    .select('id, color, size, quantity, products(id, name, sale_price)')
    .order('products(name)')
  allVariants = data || []
}

async function loadVentas() {
  const grid = document.getElementById('ventas-grid')
  grid.innerHTML = '<div class="loading" style="grid-column:1/-1"><div class="spinner"></div> Cargando...</div>'

  const { data, error } = await db
    .from('sales')
    .select('*, sale_items(*, product_variants(color, size, products(name)))')
    .order('sale_date', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) { showToast('Error al cargar ventas', 'error'); return }
  allVentas = data || []
  filterVentas()
}

function filterVentas() {
  const q      = document.getElementById('search-input').value.toLowerCase()
  const from   = document.getElementById('filter-from').value
  const to     = document.getElementById('filter-to').value
  const estado = document.getElementById('filter-estado').value

  const filtered = allVentas.filter(v => {
    const matchQ      = !q      || v.client_name.toLowerCase().includes(q)
    const matchFrom   = !from   || v.sale_date >= from
    const matchTo     = !to     || v.sale_date <= to
    const matchEstado = !estado || v.status === estado
    return matchQ && matchFrom && matchTo && matchEstado
  })
  renderVentas(filtered)
}

function renderVentas(ventas) {
  const grid = document.getElementById('ventas-grid')
  if (!ventas.length) {
    grid.innerHTML = `<div class="empty-state" style="grid-column:1/-1"><div class="empty-state-icon">🛒</div><p>Sin ventas en este período</p></div>`
    return
  }

  grid.innerHTML = ventas.map(v => {
    const items = v.sale_items || []
    const productDesc = items.map(i => {
      const p    = i.product_variants
      const name = p?.products?.name || 'Producto'
      const det  = [p?.color, p?.size].filter(Boolean).join(' / ')
      return `${name}${det ? ' · ' + det : ''} ×${i.quantity}`
    }).join(', ')

    const statusBadge = v.status === 'cancelled'
      ? '<span class="badge badge-red">Cancelada</span>'
      : v.is_installment
        ? (v.installment_2_paid
            ? '<span class="badge badge-green">Pagada</span>'
            : '<span class="badge badge-yellow">Cuota 1/2</span>')
        : '<span class="badge badge-green">Pagada</span>'

    return `
      <div class="sale-card ${v.status === 'cancelled' ? 'row-low-stock' : ''}">
        <div class="sale-card-header">
          <div class="sale-avatar">${getInitials(v.client_name)}</div>
          <div>
            <div class="sale-client">${v.client_name}</div>
            <div class="sale-date">${formatDate(v.sale_date)} · ${v.payment_method}</div>
          </div>
          <div class="sale-amount">${formatCurrency(v.total)}</div>
        </div>
        <div class="sale-detail">${productDesc || '—'}</div>
        <div style="margin-top:6px">${statusBadge}</div>
        <div class="sale-actions">
          <button class="btn btn-secondary btn-xs" onclick="verDetalle('${v.id}')">Ver detalle</button>
          ${v.status === 'active'
            ? `<button class="btn btn-danger btn-xs" onclick="cancelarVenta('${v.id}')">Cancelar</button>`
            : `<button class="btn btn-danger btn-xs" onclick="eliminarVenta('${v.id}', '${v.client_name.replace(/'/g, "\\'")}')">🗑 Eliminar</button>`
          }
        </div>
      </div>`
  }).join('')
}

// ─── Cuotas de la semana ──────────────────────────────────────────────────────

async function loadCuotasSemana() {
  const banner = document.getElementById('cuotas-semana-banner')
  const today  = todayISO()
  const nextWeek = new Date(); nextWeek.setDate(nextWeek.getDate() + 7)
  const nextWeekStr = nextWeek.toISOString().split('T')[0]

  const { data } = await db.from('sales')
    .select('client_name, total, installment_2_date, installment_2_amount')
    .eq('is_installment', true)
    .eq('installment_2_paid', false)
    .eq('status', 'active')
    .lte('installment_2_date', nextWeekStr)
    .order('installment_2_date')

  if (!data || !data.length) { banner.innerHTML = ''; return }

  const items = data.map(c => `
    <div class="cuota-list-item">
      <div class="sale-avatar" style="width:28px;height:28px;font-size:11px">${getInitials(c.client_name)}</div>
      <span><strong>${c.client_name}</strong></span>
      <span style="margin-left:auto;color:var(--morado-principal);font-weight:700">${formatCurrency(c.installment_2_amount)}</span>
      <span class="badge ${c.installment_2_date < today ? 'badge-red' : 'badge-yellow'}">${formatDate(c.installment_2_date)}</span>
    </div>`).join('')

  banner.innerHTML = `
    <div class="cuota-pending-banner">
      <div class="cuota-pending-title">🕐 Cuotas pendientes esta semana (${data.length})</div>
      ${items}
    </div>`
}

// ─── Modal Nueva Venta ────────────────────────────────────────────────────────

async function openModalNuevaVenta() {
  document.getElementById('modal-venta-titulo').textContent = 'Nueva venta'
  document.getElementById('venta-id').value = ''
  document.getElementById('venta-cliente').value = ''
  document.getElementById('venta-fecha').value = todayISO()
  document.getElementById('venta-cuotas').checked = false
  document.getElementById('cuotas-fields').style.display = 'none'
  document.getElementById('cuota1-fecha').value = todayISO()
  document.getElementById('cuota1-monto').value = ''
  document.getElementById('cuota2-fecha').value = ''
  document.getElementById('cuota2-monto').value = ''
  document.getElementById('items-container').innerHTML = ''
  document.getElementById('total-preview').textContent = '$0'

  const methods = await getPaymentMethods()
  const sel = document.getElementById('venta-metodo')
  sel.innerHTML = methods.map(m => `<option value="${m}">${m}</option>`).join('')

  addItemRow()
  openModal('modal-venta')
}

function toggleCuotas() {
  const checked = document.getElementById('venta-cuotas').checked
  document.getElementById('cuotas-fields').style.display = checked ? '' : 'none'
  if (checked) {
    document.getElementById('cuota1-fecha').value = todayISO()
    // Pre-cargar cuota1 con el total de catálogo como punto de partida
    const totalCatalogo = calcTotalCatalogo()
    if (totalCatalogo > 0 && !document.getElementById('cuota1-monto').value) {
      document.getElementById('cuota1-monto').value = totalCatalogo
    }
  }
  recalcTotal()
}

function calcTotalCatalogo() {
  let total = 0
  document.querySelectorAll('#items-container .variant-row').forEach(row => {
    const sel   = row.querySelector('.item-variant')
    const qty   = parseInt(row.querySelector('.item-qty').value) || 0
    const price = parseFloat(sel.selectedOptions[0]?.dataset.price || 0)
    total += price * qty
  })
  return total
}

// Se llama cuando cambian los montos de las cuotas
function recalcCuotas() {
  const c1 = parseFloat(document.getElementById('cuota1-monto').value) || 0
  const c2 = parseFloat(document.getElementById('cuota2-monto').value) || 0
  const totalCuotas = c1 + c2
  const totalCatalogo = calcTotalCatalogo()
  const recargo = totalCuotas - totalCatalogo

  let texto = formatCurrency(totalCuotas)
  if (recargo > 0) texto += ` <span style="font-size:13px;color:#e65100">(+${formatCurrency(recargo)} recargo)</span>`

  document.getElementById('total-preview').innerHTML = texto
}

function addItemRow() {
  const container = document.getElementById('items-container')
  const row = document.createElement('div')
  row.className = 'variant-row'
  row.style.marginBottom = '8px'

  // Build variant options
  const options = allVariants.map(v => {
    const label = `${v.products?.name || '?'} — ${v.color}${v.size ? ' / ' + v.size : ''} (Stock: ${v.quantity})`
    return `<option value="${v.id}" data-price="${v.products?.sale_price || 0}">${label}</option>`
  }).join('')

  row.innerHTML = `
    <select class="form-control item-variant" onchange="recalcTotal()" style="flex:2">
      <option value="">— Seleccionar producto —</option>
      ${options}
    </select>
    <input type="number" class="form-control item-qty" value="1" min="1" oninput="recalcTotal()" style="max-width:80px">
    <span class="item-subtotal" style="min-width:90px;text-align:right;font-weight:700;color:var(--morado-principal);font-size:14px">$0</span>
    <button type="button" class="variant-remove" onclick="this.parentElement.remove();recalcTotal()">✕</button>
  `
  container.appendChild(row)
}

function recalcTotal() {
  let total = 0
  document.querySelectorAll('#items-container .variant-row').forEach(row => {
    const sel   = row.querySelector('.item-variant')
    const qty   = parseInt(row.querySelector('.item-qty').value) || 0
    const price = parseFloat(sel.selectedOptions[0]?.dataset.price || 0)
    const sub   = price * qty
    total += sub
    row.querySelector('.item-subtotal').textContent = formatCurrency(sub)
  })

  const esCuotas = document.getElementById('venta-cuotas').checked
  if (esCuotas) {
    // Si está en modo cuotas, el total lo manejan las cuotas
    recalcCuotas()
  } else {
    document.getElementById('total-preview').textContent = formatCurrency(total)
  }
}

async function guardarVenta() {
  const cliente = document.getElementById('venta-cliente').value.trim()
  const fecha   = document.getElementById('venta-fecha').value
  const metodo  = document.getElementById('venta-metodo').value
  const cuotas  = document.getElementById('venta-cuotas').checked

  if (!cliente || !fecha || !metodo) { showToast('Completá cliente, fecha y método de pago', 'error'); return }

  // Collect items
  const itemRows = document.querySelectorAll('#items-container .variant-row')
  const items = []
  for (const row of itemRows) {
    const variantId = row.querySelector('.item-variant').value
    const qty       = parseInt(row.querySelector('.item-qty').value) || 0
    const price     = parseFloat(row.querySelector('.item-variant').selectedOptions[0]?.dataset.price || 0)
    if (!variantId || qty <= 0) continue
    items.push({ variant_id: variantId, quantity: qty, unit_price: price, subtotal: price * qty })
  }
  if (!items.length) { showToast('Agregá al menos un producto', 'error'); return }

  // Si es en cuotas, el total real = suma de las dos cuotas (puede incluir recargo)
  // Si es pago completo, el total = suma de los ítems a precio de catálogo
  const totalCatalogo = items.reduce((s, i) => s + i.subtotal, 0)
  const cuota1Monto   = cuotas ? parseFloat(document.getElementById('cuota1-monto').value) || 0 : 0
  const cuota2Monto   = cuotas ? parseFloat(document.getElementById('cuota2-monto').value) || 0 : 0
  const total         = cuotas ? cuota1Monto + cuota2Monto : totalCatalogo

  if (cuotas && total === 0) { showToast('Ingresá los montos de las cuotas', 'error'); return }

  const btn = document.getElementById('btn-guardar-venta')
  btn.disabled = true; btn.textContent = 'Guardando...'

  try {
    const saleData = {
      client_name: cliente,
      sale_date: fecha,
      payment_method: metodo,
      total,
      is_installment: cuotas,
      installment_1_date:   cuotas ? document.getElementById('cuota1-fecha').value  || null : null,
      installment_1_amount: cuotas ? parseFloat(document.getElementById('cuota1-monto').value) || null : null,
      installment_2_date:   cuotas ? document.getElementById('cuota2-fecha').value  || null : null,
      installment_2_amount: cuotas ? parseFloat(document.getElementById('cuota2-monto').value) || null : null,
      installment_2_paid: false,
      status: 'active'
    }

    const { data: sale, error: saleErr } = await db.from('sales').insert(saleData).select().single()
    if (saleErr) throw saleErr

    // Insert items
    const itemsData = items.map(i => ({ ...i, sale_id: sale.id }))
    const { error: itemsErr } = await db.from('sale_items').insert(itemsData)
    if (itemsErr) throw itemsErr

    // Discount stock
    for (const item of items) {
      const { data: vd } = await db.from('product_variants').select('quantity').eq('id', item.variant_id).single()
      if (vd) {
        await db.from('product_variants').update({ quantity: Math.max(0, vd.quantity - item.quantity) }).eq('id', item.variant_id)
      }
    }

    showToast('Venta registrada correctamente')
    closeModal('modal-venta')
    await loadVentas()
    loadCuotasSemana()
  } catch (e) {
    showToast('Error al guardar: ' + e.message, 'error')
  } finally {
    btn.disabled = false; btn.textContent = 'Registrar venta'
  }
}

// ─── Cancelar venta ───────────────────────────────────────────────────────────

async function cancelarVenta(id) {
  if (!confirm('¿Cancelar esta venta? El stock será repuesto.')) return

  const venta = allVentas.find(v => v.id === id)
  if (!venta) return

  const { error } = await db.from('sales').update({ status: 'cancelled' }).eq('id', id)
  if (error) { showToast('Error al cancelar', 'error'); return }

  // Restore stock
  for (const item of (venta.sale_items || [])) {
    const { data: vd } = await db.from('product_variants').select('quantity').eq('id', item.variant_id).single()
    if (vd) await db.from('product_variants').update({ quantity: vd.quantity + item.quantity }).eq('id', item.variant_id)
  }

  showToast('Venta cancelada y stock repuesto')
  await loadVentas()
}

// ─── Eliminar venta (solo canceladas) ────────────────────────────────────────

async function eliminarVenta(id, cliente) {
  if (!confirm(`¿Eliminar definitivamente la venta de "${cliente}"?\n\nEsta acción no se puede deshacer.`)) return

  // Primero eliminar los items (no hay CASCADE en sale_items)
  const { error: itemsErr } = await db.from('sale_items').delete().eq('sale_id', id)
  if (itemsErr) { showToast('Error al eliminar items: ' + itemsErr.message, 'error'); return }

  // Luego eliminar la venta
  const { error } = await db.from('sales').delete().eq('id', id)
  if (error) { showToast('Error al eliminar: ' + error.message, 'error'); return }

  showToast('Venta eliminada correctamente')
  await loadVentas()
}

// ─── Ver detalle ──────────────────────────────────────────────────────────────

function verDetalle(id) {
  const v = allVentas.find(x => x.id === id)
  if (!v) return

  const items = (v.sale_items || []).map(i => {
    const p = i.product_variants
    const name = p?.products?.name || '—'
    const det  = [p?.color, p?.size].filter(Boolean).join(' / ')
    return `<tr>
      <td>${name}${det ? ' <span class="text-muted">· ' + det + '</span>' : ''}</td>
      <td>${i.quantity}</td>
      <td>${formatCurrency(i.unit_price)}</td>
      <td><strong>${formatCurrency(i.subtotal)}</strong></td>
    </tr>`
  }).join('')

  document.getElementById('detalle-body').innerHTML = `
    <div style="display:flex;justify-content:space-between;margin-bottom:12px">
      <div>
        <div style="font-weight:700;font-size:16px;color:var(--morado-oscuro)">${v.client_name}</div>
        <div class="text-muted" style="font-size:12px">${formatDate(v.sale_date)} · ${v.payment_method}</div>
      </div>
      <div style="font-size:22px;font-weight:800;color:var(--morado-principal)">${formatCurrency(v.total)}</div>
    </div>
    <table>
      <thead><tr><th>Producto</th><th>Cant.</th><th>P. Unit.</th><th>Subtotal</th></tr></thead>
      <tbody>${items}</tbody>
    </table>
    ${v.is_installment ? `
    <div style="margin-top:14px;padding:12px;background:var(--morado-extra-claro);border-radius:8px;font-size:13px">
      <strong>Cuotas:</strong><br>
      1° cuota: ${formatDate(v.installment_1_date)} — ${formatCurrency(v.installment_1_amount)} ✓ Cobrada<br>
      2° cuota: ${formatDate(v.installment_2_date)} — ${formatCurrency(v.installment_2_amount)}
      ${v.installment_2_paid ? ' ✓ Cobrada' : ' <span class="badge badge-yellow">Pendiente</span>'}
    </div>` : ''}
  `

  const footer = document.getElementById('detalle-footer')
  footer.innerHTML = ''
  if (v.status === 'active' && v.is_installment && !v.installment_2_paid) {
    const btn = document.createElement('button')
    btn.className = 'btn btn-success'
    btn.textContent = '✓ Marcar 2° cuota cobrada'
    btn.onclick = () => marcarCuotaPagada(v.id)
    footer.appendChild(btn)
  }
  const closeBtn = document.createElement('button')
  closeBtn.className = 'btn btn-secondary'
  closeBtn.textContent = 'Cerrar'
  closeBtn.onclick = () => closeModal('modal-detalle')
  footer.appendChild(closeBtn)

  openModal('modal-detalle')
}

async function marcarCuotaPagada(id) {
  const { error } = await db.from('sales').update({
    installment_2_paid: true,
    installment_2_paid_at: new Date().toISOString()
  }).eq('id', id)
  if (error) { showToast('Error', 'error'); return }
  showToast('2° cuota marcada como cobrada')
  closeModal('modal-detalle')
  await loadVentas()
}
