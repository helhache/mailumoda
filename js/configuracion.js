// ─── Configuración ────────────────────────────────────────────────────────────

let paymentMethods    = []
let expenseCategories = []

document.addEventListener('DOMContentLoaded', async () => {
  renderLayout('configuracion')
  await loadSettings()
})

async function loadSettings() {
  const s = await getSettings()

  // Stock mínimo
  document.getElementById('min-stock-val').value = s.min_stock || '3'

  // Métodos de pago
  try { paymentMethods = JSON.parse(s.payment_methods || '[]') } catch { paymentMethods = [] }
  renderPaymentMethods()

  // Categorías de gastos
  try { expenseCategories = JSON.parse(s.expense_categories || '[]') } catch { expenseCategories = [] }
  renderExpenseCategories()
}

// ─── Stock mínimo ─────────────────────────────────────────────────────────────

async function saveMinStock() {
  const val = parseInt(document.getElementById('min-stock-val').value) || 3
  const { error } = await db.from('settings').upsert({ key: 'min_stock', value: String(val) })
  if (error) { showToast('Error al guardar', 'error'); return }
  invalidateSettingsCache()
  showToast('Stock mínimo actualizado')
}

// ─── Métodos de pago ──────────────────────────────────────────────────────────

function renderPaymentMethods() {
  const list = document.getElementById('payment-methods-list')
  if (!paymentMethods.length) {
    list.innerHTML = '<p class="text-muted" style="font-size:13px">Sin métodos cargados.</p>'
    return
  }
  list.innerHTML = paymentMethods.map((m, i) => `
    <div class="settings-list-item">
      <span>💳 ${m}</span>
      <button class="btn btn-danger btn-xs" onclick="removePaymentMethod(${i})">✕ Quitar</button>
    </div>`).join('')
}

async function addPaymentMethod() {
  const input = document.getElementById('new-payment-method')
  const val   = input.value.trim()
  if (!val) return
  if (paymentMethods.includes(val)) { showToast('Ya existe ese método', 'error'); return }
  paymentMethods.push(val)
  await savePaymentMethods()
  input.value = ''
}

async function removePaymentMethod(index) {
  if (!confirm(`¿Quitar "${paymentMethods[index]}"?`)) return
  paymentMethods.splice(index, 1)
  await savePaymentMethods()
}

async function savePaymentMethods() {
  const { error } = await db.from('settings').upsert({ key: 'payment_methods', value: JSON.stringify(paymentMethods) })
  if (error) { showToast('Error al guardar', 'error'); return }
  invalidateSettingsCache()
  renderPaymentMethods()
  showToast('Métodos de pago actualizados')
}

// ─── Categorías de gastos ─────────────────────────────────────────────────────

function renderExpenseCategories() {
  const list = document.getElementById('expense-categories-list')
  if (!expenseCategories.length) {
    list.innerHTML = '<p class="text-muted" style="font-size:13px">Sin categorías cargadas.</p>'
    return
  }
  list.innerHTML = expenseCategories.map((c, i) => `
    <div class="settings-list-item">
      <span>🏷 ${c}</span>
      <button class="btn btn-danger btn-xs" onclick="removeExpenseCategory(${i})">✕ Quitar</button>
    </div>`).join('')
}

async function addExpenseCategory() {
  const input = document.getElementById('new-expense-cat')
  const val   = input.value.trim()
  if (!val) return
  if (expenseCategories.includes(val)) { showToast('Ya existe esa categoría', 'error'); return }
  expenseCategories.push(val)
  await saveExpenseCategories()
  input.value = ''
}

async function removeExpenseCategory(index) {
  if (!confirm(`¿Quitar "${expenseCategories[index]}"?`)) return
  expenseCategories.splice(index, 1)
  await saveExpenseCategories()
}

async function saveExpenseCategories() {
  const { error } = await db.from('settings').upsert({ key: 'expense_categories', value: JSON.stringify(expenseCategories) })
  if (error) { showToast('Error al guardar', 'error'); return }
  invalidateSettingsCache()
  renderExpenseCategories()
  showToast('Categorías actualizadas')
}
