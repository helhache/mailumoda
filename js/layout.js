// ─── Sidebar layout ───────────────────────────────────────────────────────────

function getBasePath() {
  return window.location.pathname.replace(/\\/g, '/').includes('/pages/') ? '../' : ''
}

function renderLayout(activeModule) {
  const base = getBasePath()

  const navItems = [
    { id: 'dashboard',    icon: '📊', label: 'Dashboard',    href: base + 'index.html' },
    { id: 'productos',    icon: '📦', label: 'Productos',    href: base + 'pages/productos.html' },
    { id: 'stock',        icon: '🗃️', label: 'Stock',        href: base + 'pages/stock.html' },
    { id: 'ventas',       icon: '🛒', label: 'Ventas',       href: base + 'pages/ventas.html' },
    { id: 'cuotas',       icon: '🕐', label: 'Cuotas',       href: base + 'pages/cuotas.html', badge: true },
    { id: 'gastos',       icon: '💰', label: 'Gastos',       href: base + 'pages/gastos.html' },
    { id: 'calculadora',  icon: '🧮', label: 'Calculadora',  href: base + 'pages/calculadora.html' },
  ]

  const navHTML = navItems.map(item => `
    <a href="${item.href}" class="nav-item ${activeModule === item.id ? 'active' : ''}">
      <span class="nav-icon">${item.icon}</span>
      <span class="nav-label">${item.label}</span>
      ${item.badge ? `<span class="nav-badge" id="cuotas-badge" style="display:none">0</span>` : ''}
    </a>
  `).join('')

  document.getElementById('sidebar-container').innerHTML = `
    <div class="sidebar">
      <div class="sidebar-logo">
        <div class="brand-name">Mailu</div>
        <div class="brand-sub">MODA</div>
      </div>
      <nav class="sidebar-nav">
        ${navHTML}
      </nav>
      <div class="sidebar-footer">
        <a href="${base}pages/configuracion.html" class="nav-item ${activeModule === 'configuracion' ? 'active' : ''}">
          <span class="nav-icon">⚙️</span>
          <span class="nav-label">Configuración</span>
        </a>
      </div>
    </div>
  `

  // Load overdue cuotas count for badge
  loadCuotasBadge()
}

async function loadCuotasBadge() {
  try {
    const today = todayISO()
    const { count } = await db.from('sales')
      .select('id', { count: 'exact', head: true })
      .eq('is_installment', true)
      .eq('installment_2_paid', false)
      .eq('status', 'active')
      .lte('installment_2_date', today)

    const badge = document.getElementById('cuotas-badge')
    if (badge && count > 0) {
      badge.textContent = count
      badge.style.display = 'inline-block'
    }
  } catch (_) {}
}
