// ─── Dashboard ────────────────────────────────────────────────────────────────

let chartDaily = null
let chartRubros = null

document.addEventListener('DOMContentLoaded', () => {
  renderLayout('dashboard')
  setCurrentMonth()
  loadDashboard()
})

function setCurrentMonth() {
  document.getElementById('date-from').value = firstDayOfMonth()
  document.getElementById('date-to').value = todayISO()
}

async function loadDashboard() {
  const from = document.getElementById('date-from').value || firstDayOfMonth()
  const to   = document.getElementById('date-to').value   || todayISO()

  await Promise.all([
    loadKPIs(from, to),
    loadChartDaily(from, to),
    loadChartRubros(from, to),
    loadTopProductos(from, to)
  ])
}

async function loadKPIs(from, to) {
  const grid = document.getElementById('kpi-grid')
  grid.innerHTML = '<div class="loading"><div class="spinner"></div> Cargando...</div>'

  const [salesRes, expensesRes, stockRes] = await Promise.all([
    db.from('sales')
      .select('total, sale_items(quantity, unit_price, product_variants(products(list_price)))')
      .eq('status', 'active').gte('sale_date', from).lte('sale_date', to),
    db.from('expenses').select('amount').gte('expense_date', from).lte('expense_date', to),
    db.from('product_variants').select('quantity, products(list_price, sale_price)')
  ])

  const totalVentas = (salesRes.data || []).reduce((s, r) => s + Number(r.total), 0)
  const totalGastos = (expensesRes.data || []).reduce((s, r) => s + Number(r.amount), 0)

  // Ganancia neta = total cobrado al cliente (incluye recargo de cuotas si aplica)
  //                 - costo de lista de los productos vendidos
  //                 - gastos del período
  const margenVentas = (salesRes.data || []).reduce((acc, sale) => {
    const costoVenta = (sale.sale_items || []).reduce((s, item) => {
      const listPrice = Number(item.product_variants?.products?.list_price || 0)
      return s + listPrice * Number(item.quantity)
    }, 0)
    return acc + Number(sale.total) - costoVenta
  }, 0)
  const ganancia = margenVentas - totalGastos

  const capitalStock = (stockRes.data || []).reduce((s, r) => s + (Number(r.quantity) * Number(r.products?.sale_price || 0)), 0)
  const capitalInv   = (stockRes.data || []).reduce((s, r) => s + (Number(r.quantity) * Number(r.products?.list_price || 0)), 0)

  grid.innerHTML = `
    <div class="kpi-card">
      <div class="kpi-icon">🛒</div>
      <div class="kpi-label">Ventas del período</div>
      <div class="kpi-value">${formatCurrency(totalVentas)}</div>
      <div class="kpi-sub">${(salesRes.data || []).length} transacciones</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-icon">📈</div>
      <div class="kpi-label">Ganancia neta</div>
      <div class="kpi-value" style="color:${ganancia >= 0 ? '#2e7d32' : 'var(--rojo)'}">${formatCurrency(ganancia)}</div>
      <div class="kpi-sub">Margen de ventas − gastos</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-icon">📦</div>
      <div class="kpi-label">Capital en stock</div>
      <div class="kpi-value">${formatCurrency(capitalStock)}</div>
      <div class="kpi-sub">A precio de venta</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-icon">💸</div>
      <div class="kpi-label">Capital invertido</div>
      <div class="kpi-value">${formatCurrency(capitalInv)}</div>
      <div class="kpi-sub">A precio de lista</div>
    </div>
  `
}

async function loadChartDaily(from, to) {
  const { data } = await db.from('sales')
    .select('sale_date, total')
    .eq('status', 'active')
    .gte('sale_date', from)
    .lte('sale_date', to)
    .order('sale_date')

  const d0 = new Date(from), d1 = new Date(to)
  const diffDays = Math.round((d1 - d0) / (1000 * 60 * 60 * 24))
  const agruparPorMes = diffDays > 31

  let labels, values

  if (agruparPorMes) {
    // Agrupar por mes (YYYY-MM)
    const byMonth = {}
    for (let d = new Date(d0); d <= d1; d.setMonth(d.getMonth() + 1)) {
      const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
      byMonth[k] = 0
    }
    ;(data || []).forEach(r => {
      const k = r.sale_date.slice(0, 7)
      byMonth[k] = (byMonth[k] || 0) + Number(r.total)
    })
    const meses = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic']
    labels = Object.keys(byMonth).map(k => {
      const [y, m] = k.split('-')
      return `${meses[parseInt(m) - 1]} ${y}`
    })
    values = Object.values(byMonth)
  } else {
    // Agrupar por día (vista mensual)
    const byDate = {}
    for (let d = new Date(d0); d <= d1; d.setDate(d.getDate() + 1)) {
      const k = d.toISOString().split('T')[0]
      byDate[k] = 0
    }
    ;(data || []).forEach(r => { byDate[r.sale_date] = (byDate[r.sale_date] || 0) + Number(r.total) })
    labels = Object.keys(byDate).map(k => {
      const [, m, day] = k.split('-')
      return `${day}/${m}`
    })
    values = Object.values(byDate)
  }

  const maxVal = Math.max(...values, 0)

  if (chartDaily) chartDaily.destroy()
  const ctx = document.getElementById('chart-daily').getContext('2d')
  chartDaily = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [{
        label: 'Ventas',
        data: values,
        backgroundColor: 'rgba(123,94,167,0.7)',
        borderColor: '#7B5EA7',
        borderWidth: 1,
        borderRadius: 4
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        datalabels: { display: false }   // sin etiquetas en barras
      },
      scales: {
        y: {
          beginAtZero: true,
          min: 0,
          suggestedMax: maxVal > 0 ? undefined : 1000,
          ticks: {
            precision: 0,
            callback: v => {
              if (!Number.isInteger(v)) return null   // ocultar decimales
              return '$' + v.toLocaleString('es-AR')
            }
          },
          grid: { color: 'rgba(0,0,0,0.04)' }
        },
        x: {
          ticks: {
            maxRotation: 45,
            font: { size: agruparPorMes ? 11 : 10 }
          },
          grid: { display: false }
        }
      }
    }
  })
}

async function loadChartRubros(from, to) {
  const { data: items } = await db.from('sale_items')
    .select('subtotal, product_variants(products(category))')
    .gte('sales.sale_date', from)

  // Get sales in range and join
  const { data: sales } = await db.from('sales')
    .select('id, sale_date, sale_items(subtotal, product_variants(products(category)))')
    .eq('status', 'active')
    .gte('sale_date', from)
    .lte('sale_date', to)

  const byRubro = {}
  ;(sales || []).forEach(s => {
    ;(s.sale_items || []).forEach(item => {
      const cat = item.product_variants?.products?.category || 'Sin categoría'
      byRubro[cat] = (byRubro[cat] || 0) + Number(item.subtotal)
    })
  })

  const colors = ['#7B5EA7','#C9A84C','#B89CC8','#E24B4A','#4A3060','#a0c4ff','#ffadad','#caffbf']
  const labels = Object.keys(byRubro)
  const values = Object.values(byRubro)

  const totalRubros = values.reduce((a, b) => a + b, 0)

  if (chartRubros) chartRubros.destroy()
  const ctx = document.getElementById('chart-rubros').getContext('2d')
  chartRubros = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: colors.slice(0, labels.length),
        borderWidth: 2,
        borderColor: '#fff'
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { font: { size: 11 }, padding: 10 }
        },
        datalabels: {
          color: '#fff',
          font: { weight: 'bold', size: 12 },
          formatter: (value) => {
            if (totalRubros === 0) return ''
            const pct = (value / totalRubros * 100).toFixed(1)
            return pct + '%'
          },
          // Ocultar si el segmento es muy chico (< 5%) para no solapar
          display: (ctx) => {
            const val = ctx.dataset.data[ctx.dataIndex]
            return totalRubros > 0 && (val / totalRubros) >= 0.05
          }
        }
      }
    }
  })
}

async function loadTopProductos(from, to) {
  const container = document.getElementById('chart-top-productos')
  container.innerHTML = '<div class="loading"><div class="spinner"></div></div>'

  const { data: sales } = await db.from('sales')
    .select('sale_items(quantity, product_variants(products(name)))')
    .eq('status', 'active')
    .gte('sale_date', from)
    .lte('sale_date', to)

  const byProduct = {}
  ;(sales || []).forEach(s => {
    ;(s.sale_items || []).forEach(item => {
      const name = item.product_variants?.products?.name || 'Desconocido'
      byProduct[name] = (byProduct[name] || 0) + Number(item.quantity)
    })
  })

  const sorted = Object.entries(byProduct).sort((a, b) => b[1] - a[1]).slice(0, 10)
  if (!sorted.length) {
    container.innerHTML = '<div class="empty-state" style="padding:24px"><p>Sin datos en el período</p></div>'
    return
  }

  const max = sorted[0][1]
  container.innerHTML = sorted.map(([name, qty], i) => `
    <div style="display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:0.5px solid rgba(0,0,0,0.05)">
      <div style="width:22px;font-size:12px;font-weight:800;color:${i < 3 ? 'var(--dorado)' : 'var(--gris-suave)'};text-align:center">${i + 1}</div>
      <div style="width:160px;font-size:13px;font-weight:600;color:var(--morado-oscuro);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${name}</div>
      <div style="flex:1;background:#f0eaf8;border-radius:4px;height:10px;overflow:hidden">
        <div style="height:100%;width:${(qty/max*100).toFixed(1)}%;background:var(--morado-principal);border-radius:4px;transition:width 0.4s"></div>
      </div>
      <div style="width:60px;text-align:right;font-size:13px;font-weight:700;color:var(--morado-principal)">${qty} u.</div>
    </div>
  `).join('')
}

// ─── Exportar PDF ─────────────────────────────────────────────────────────────

async function exportPDF() {
  const { jsPDF } = window.jspdf
  const doc = new jsPDF()
  const from = document.getElementById('date-from').value
  const to   = document.getElementById('date-to').value

  doc.setFontSize(20)
  doc.setTextColor(74, 48, 96)
  doc.text('Mailu Moda', 20, 20)
  doc.setFontSize(12)
  doc.setTextColor(100)
  doc.text(`Resumen del período: ${formatDate(from)} — ${formatDate(to)}`, 20, 30)
  doc.setLineWidth(0.5)
  doc.setDrawColor(74, 48, 96)
  doc.line(20, 34, 190, 34)

  // KPI values from DOM
  const kpiCards = document.querySelectorAll('.kpi-card')
  let y = 46
  kpiCards.forEach(card => {
    const label = card.querySelector('.kpi-label')?.textContent || ''
    const value = card.querySelector('.kpi-value')?.textContent || ''
    doc.setFontSize(10)
    doc.setTextColor(100)
    doc.text(label, 20, y)
    doc.setFontSize(14)
    doc.setTextColor(74, 48, 96)
    doc.text(value, 20, y + 7)
    y += 20
  })

  doc.save(`mailu-moda-${from}-${to}.pdf`)
  showToast('PDF exportado correctamente')
}

// ─── Exportar Excel ───────────────────────────────────────────────────────────

async function exportExcel() {
  const from = document.getElementById('date-from').value
  const to   = document.getElementById('date-to').value

  const [salesRes, expensesRes] = await Promise.all([
    db.from('sales').select('*').eq('status', 'active').gte('sale_date', from).lte('sale_date', to).order('sale_date'),
    db.from('expenses').select('*').gte('expense_date', from).lte('expense_date', to).order('expense_date')
  ])

  const wb = XLSX.utils.book_new()

  const salesData = (salesRes.data || []).map(s => ({
    Fecha: formatDate(s.sale_date),
    Cliente: s.client_name,
    'Método de pago': s.payment_method,
    Total: s.total,
    'En cuotas': s.is_installment ? 'Sí' : 'No',
    Estado: s.status === 'active' ? 'Activa' : 'Cancelada'
  }))
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(salesData), 'Ventas')

  const expData = (expensesRes.data || []).map(e => ({
    Fecha: formatDate(e.expense_date),
    Categoría: e.category,
    Monto: e.amount,
    Descripción: e.description || ''
  }))
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expData), 'Gastos')

  XLSX.writeFile(wb, `mailu-moda-${from}-${to}.xlsx`)
  showToast('Excel exportado correctamente')
}
