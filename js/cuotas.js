// ─── Cuotas ───────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', () => {
  renderLayout('cuotas')
  loadCuotas()
})

async function loadCuotas() {
  const today = todayISO()

  const { data, error } = await db
    .from('sales')
    .select('id, client_name, total, installment_2_date, installment_2_amount, installment_2_paid, installment_2_paid_at, sale_items(product_variants(products(name)))')
    .eq('is_installment', true)
    .eq('status', 'active')
    .order('installment_2_date')

  if (error) { showToast('Error al cargar cuotas', 'error'); return }

  const pendientes = (data || []).filter(c => !c.installment_2_paid)
  const cobradas   = (data || []).filter(c =>  c.installment_2_paid)

  renderPendientes(pendientes, today)
  renderCobradas(cobradas)
}

function getProductDesc(sale) {
  const items = sale.sale_items || []
  return items.map(i => i.product_variants?.products?.name || '—').join(', ') || '—'
}

function renderPendientes(cuotas, today) {
  const section = document.getElementById('cuotas-pendientes-section')

  if (!cuotas.length) {
    section.innerHTML = `
      <div class="empty-state">
        <div class="empty-state-icon">🎉</div>
        <p>No hay cuotas pendientes</p>
      </div>`
    return
  }

  section.innerHTML = `
    <div class="card-title" style="margin-bottom:12px">🕐 Pendientes de cobro (${cuotas.length})</div>
    <div class="card" style="padding:0;overflow:hidden">
      <table>
        <thead>
          <tr>
            <th>Cliente</th>
            <th>Producto</th>
            <th>Vencimiento</th>
            <th>Monto</th>
            <th>Estado</th>
            <th>Acción</th>
          </tr>
        </thead>
        <tbody>
          ${cuotas.map(c => {
            const vencida = c.installment_2_date < today
            return `
              <tr class="${vencida ? 'row-overdue' : ''}">
                <td>
                  <div style="display:flex;align-items:center;gap:8px">
                    <div class="sale-avatar" style="width:30px;height:30px;font-size:11px">${getInitials(c.client_name)}</div>
                    <strong>${c.client_name}</strong>
                  </div>
                </td>
                <td class="text-muted" style="font-size:12px">${getProductDesc(c)}</td>
                <td>
                  <span class="${vencida ? 'text-danger' : ''}">${formatDate(c.installment_2_date)}</span>
                </td>
                <td><strong>${formatCurrency(c.installment_2_amount)}</strong></td>
                <td>
                  ${vencida
                    ? '<span class="badge badge-red">⚠ Vencida</span>'
                    : '<span class="badge badge-yellow">Pendiente</span>'}
                </td>
                <td>
                  <button class="btn btn-success btn-xs" onclick="marcarPagada('${c.id}')">✓ Cobrada</button>
                </td>
              </tr>`
          }).join('')}
        </tbody>
      </table>
    </div>`
}

function renderCobradas(cuotas) {
  const section = document.getElementById('cuotas-cobradas-section')

  if (!cuotas.length) {
    section.innerHTML = '<p class="text-muted" style="font-size:13px;padding:8px 0">Sin cuotas cobradas este mes.</p>'
    return
  }

  section.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Cliente</th>
          <th>Producto</th>
          <th>Cobrada el</th>
          <th>Monto</th>
        </tr>
      </thead>
      <tbody>
        ${cuotas.map(c => `
          <tr>
            <td>
              <div style="display:flex;align-items:center;gap:8px">
                <div class="sale-avatar" style="width:28px;height:28px;font-size:11px">${getInitials(c.client_name)}</div>
                ${c.client_name}
              </div>
            </td>
            <td class="text-muted" style="font-size:12px">${getProductDesc(c)}</td>
            <td class="text-muted">${c.installment_2_paid_at ? formatDate(c.installment_2_paid_at.split('T')[0]) : '—'}</td>
            <td><strong class="text-success">${formatCurrency(c.installment_2_amount)}</strong></td>
          </tr>`).join('')}
      </tbody>
    </table>`
}

async function marcarPagada(id) {
  const { error } = await db.from('sales').update({
    installment_2_paid:    true,
    installment_2_paid_at: new Date().toISOString()
  }).eq('id', id)

  if (error) { showToast('Error al actualizar', 'error'); return }
  showToast('Cuota marcada como cobrada ✓')
  loadCuotas()
}
