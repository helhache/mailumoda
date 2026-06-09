// ─── Gastos ───────────────────────────────────────────────────────────────────

document.addEventListener('DOMContentLoaded', async () => {
  renderLayout('gastos')
  document.getElementById('filter-from').value = firstDayOfMonth()
  document.getElementById('filter-to').value   = todayISO()
  document.getElementById('gasto-fecha').value  = todayISO()
  await loadCategorias()
  await loadGastos()
})

async function loadCategorias() {
  const cats = await getExpenseCategories()
  const sel  = document.getElementById('gasto-categoria')
  sel.innerHTML = cats.map(c => `<option value="${c}">${c}</option>`).join('')
}

async function loadGastos() {
  const from = document.getElementById('filter-from').value
  const to   = document.getElementById('filter-to').value
  const tbody = document.getElementById('gastos-tbody')
  tbody.innerHTML = '<tr><td colspan="5"><div class="loading"><div class="spinner"></div> Cargando...</div></td></tr>'

  const { data, error } = await db
    .from('expenses')
    .select('*')
    .gte('expense_date', from)
    .lte('expense_date', to)
    .order('expense_date', { ascending: false })

  if (error) { showToast('Error al cargar gastos', 'error'); return }

  const gastos = data || []
  const total  = gastos.reduce((s, g) => s + Number(g.amount), 0)

  document.getElementById('total-gastos').textContent = formatCurrency(total)

  if (!gastos.length) {
    tbody.innerHTML = `<tr><td colspan="5"><div class="empty-state"><div class="empty-state-icon">💰</div><p>Sin gastos en este período</p></div></td></tr>`
    return
  }

  tbody.innerHTML = gastos.map(g => `
    <tr>
      <td>${formatDate(g.expense_date)}</td>
      <td><span class="badge badge-purple">${g.category}</span></td>
      <td class="text-muted">${g.description || '—'}</td>
      <td><strong class="text-danger">${formatCurrency(g.amount)}</strong></td>
      <td>
        <button class="btn btn-danger btn-xs" onclick="eliminarGasto('${g.id}')">🗑</button>
      </td>
    </tr>`).join('')
}

async function agregarGasto() {
  const fecha  = document.getElementById('gasto-fecha').value
  const cat    = document.getElementById('gasto-categoria').value
  const monto  = parseFloat(document.getElementById('gasto-monto').value)
  const desc   = document.getElementById('gasto-descripcion').value.trim()

  if (!fecha || !cat || isNaN(monto) || monto <= 0) {
    showToast('Completá fecha, categoría y monto', 'error'); return
  }

  const { error } = await db.from('expenses').insert({
    expense_date: fecha,
    category: cat,
    amount: monto,
    description: desc || null
  })

  if (error) { showToast('Error al guardar: ' + error.message, 'error'); return }

  showToast('Gasto registrado')
  document.getElementById('gasto-monto').value = ''
  document.getElementById('gasto-descripcion').value = ''
  await loadGastos()
}

async function eliminarGasto(id) {
  if (!confirm('¿Eliminar este gasto?')) return
  const { error } = await db.from('expenses').delete().eq('id', id)
  if (error) { showToast('Error al eliminar', 'error'); return }
  showToast('Gasto eliminado')
  await loadGastos()
}
