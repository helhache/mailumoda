-- =============================================
-- MAILU MODA — Setup de base de datos Supabase
-- Ejecutar en: Supabase > SQL Editor > New query
-- =============================================

-- Productos
CREATE TABLE IF NOT EXISTS products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  supplier text,
  category text,
  list_price numeric NOT NULL DEFAULT 0,
  sale_price numeric NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE products DISABLE ROW LEVEL SECURITY;

-- Variantes de producto (color + talle + stock)
CREATE TABLE IF NOT EXISTS product_variants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid REFERENCES products(id) ON DELETE CASCADE,
  color text NOT NULL,
  size text,
  quantity integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE product_variants DISABLE ROW LEVEL SECURITY;

-- Ventas
CREATE TABLE IF NOT EXISTS sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name text NOT NULL,
  payment_method text NOT NULL,
  total numeric NOT NULL DEFAULT 0,
  is_installment boolean DEFAULT false,
  installment_1_date date,
  installment_1_amount numeric,
  installment_2_date date,
  installment_2_amount numeric,
  installment_2_paid boolean DEFAULT false,
  installment_2_paid_at timestamptz,
  status text DEFAULT 'active',
  sale_date date DEFAULT CURRENT_DATE,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE sales DISABLE ROW LEVEL SECURITY;

-- Ítems de venta
CREATE TABLE IF NOT EXISTS sale_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sale_id uuid REFERENCES sales(id) ON DELETE CASCADE,
  variant_id uuid REFERENCES product_variants(id),
  quantity integer NOT NULL DEFAULT 1,
  unit_price numeric NOT NULL DEFAULT 0,
  subtotal numeric NOT NULL DEFAULT 0
);
ALTER TABLE sale_items DISABLE ROW LEVEL SECURITY;

-- Gastos
CREATE TABLE IF NOT EXISTS expenses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  expense_date date NOT NULL DEFAULT CURRENT_DATE,
  category text NOT NULL,
  amount numeric NOT NULL DEFAULT 0,
  description text,
  created_at timestamptz DEFAULT now()
);
ALTER TABLE expenses DISABLE ROW LEVEL SECURITY;

-- Configuración global
CREATE TABLE IF NOT EXISTS settings (
  key text PRIMARY KEY,
  value text NOT NULL
);
ALTER TABLE settings DISABLE ROW LEVEL SECURITY;

-- Valores iniciales de configuración
INSERT INTO settings (key, value) VALUES
  ('min_stock', '3'),
  ('payment_methods', '["Efectivo","Transferencia","Mercado Pago","Tarjeta"]'),
  ('expense_categories', '["Bolsas","Envíos","Cadete","Packaging","Publicidad"]')
ON CONFLICT (key) DO NOTHING;
