BEGIN;

-- =========================================================
-- CUSTOMERS
-- =========================================================

CREATE TABLE customers (
  id SERIAL PRIMARY KEY,

  customer_code VARCHAR(50) NOT NULL UNIQUE,

  name VARCHAR(150) NOT NULL,

  email VARCHAR(150),

  phone VARCHAR(30),

  billing_address TEXT,

  tax_number VARCHAR(100),

  status VARCHAR(20) NOT NULL DEFAULT 'Active'
    CHECK (status IN ('Active', 'Inactive')),

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);


-- =========================================================
-- PRODUCTS / SERVICES
-- =========================================================

CREATE TABLE products_services (
  id SERIAL PRIMARY KEY,

  item_code VARCHAR(50) NOT NULL UNIQUE,

  name VARCHAR(150) NOT NULL,

  description TEXT,

  item_type VARCHAR(20) NOT NULL
    CHECK (item_type IN ('Product', 'Service')),

  unit VARCHAR(30) NOT NULL DEFAULT 'unit',

  unit_price NUMERIC(12,2) NOT NULL DEFAULT 0
    CHECK (unit_price >= 0),

  tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0
    CHECK (tax_rate >= 0 AND tax_rate <= 100),

  status VARCHAR(20) NOT NULL DEFAULT 'Active'
    CHECK (status IN ('Active', 'Inactive')),

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);


-- =========================================================
-- INVOICES
-- =========================================================

CREATE TABLE invoices (
  id SERIAL PRIMARY KEY,

  invoice_number VARCHAR(50) NOT NULL UNIQUE,

  customer_id INTEGER NOT NULL
    REFERENCES customers(id)
    ON DELETE RESTRICT,

  invoice_date DATE NOT NULL DEFAULT CURRENT_DATE,

  due_date DATE,

  status VARCHAR(30) NOT NULL DEFAULT 'Draft'
    CHECK (
      status IN (
        'Draft',
        'Sent',
        'Partially Paid',
        'Paid',
        'Overdue',
        'Cancelled'
      )
    ),

  subtotal NUMERIC(12,2) NOT NULL DEFAULT 0
    CHECK (subtotal >= 0),

  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0
    CHECK (discount_amount >= 0),

  tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0
    CHECK (tax_amount >= 0),

  total_amount NUMERIC(12,2) NOT NULL DEFAULT 0
    CHECK (total_amount >= 0),

  paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0
    CHECK (paid_amount >= 0),

  outstanding_amount NUMERIC(12,2) NOT NULL DEFAULT 0
    CHECK (outstanding_amount >= 0),

  notes TEXT,

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CHECK (
    due_date IS NULL
    OR due_date >= invoice_date
  )
);


-- =========================================================
-- INVOICE ITEMS
-- =========================================================

CREATE TABLE invoice_items (
  id SERIAL PRIMARY KEY,

  invoice_id INTEGER NOT NULL
    REFERENCES invoices(id)
    ON DELETE CASCADE,

  product_service_id INTEGER
    REFERENCES products_services(id)
    ON DELETE SET NULL,

  item_name VARCHAR(150) NOT NULL,

  description TEXT,

  quantity NUMERIC(12,2) NOT NULL
    CHECK (quantity > 0),

  unit_price NUMERIC(12,2) NOT NULL
    CHECK (unit_price >= 0),

  discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0
    CHECK (discount_amount >= 0),

  tax_rate NUMERIC(5,2) NOT NULL DEFAULT 0
    CHECK (tax_rate >= 0 AND tax_rate <= 100),

  tax_amount NUMERIC(12,2) NOT NULL DEFAULT 0
    CHECK (tax_amount >= 0),

  line_total NUMERIC(12,2) NOT NULL DEFAULT 0
    CHECK (line_total >= 0),

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);


-- =========================================================
-- PAYMENTS
-- =========================================================

CREATE TABLE payments (
  id SERIAL PRIMARY KEY,

  invoice_id INTEGER NOT NULL
    REFERENCES invoices(id)
    ON DELETE CASCADE,

  payment_date DATE NOT NULL DEFAULT CURRENT_DATE,

  amount NUMERIC(12,2) NOT NULL
    CHECK (amount > 0),

  payment_method VARCHAR(30) NOT NULL
    CHECK (
      payment_method IN (
        'Cash',
        'Bank Transfer',
        'UPI',
        'Card',
        'Cheque',
        'Other'
      )
    ),

  reference_number VARCHAR(100),

  notes TEXT,

  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,

  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);


-- =========================================================
-- INDEXES
-- =========================================================

CREATE INDEX idx_customers_status
  ON customers(status);

CREATE INDEX idx_products_services_status
  ON products_services(status);

CREATE INDEX idx_products_services_type
  ON products_services(item_type);

CREATE INDEX idx_invoices_customer_id
  ON invoices(customer_id);

CREATE INDEX idx_invoices_status
  ON invoices(status);

CREATE INDEX idx_invoices_invoice_date
  ON invoices(invoice_date);

CREATE INDEX idx_invoices_due_date
  ON invoices(due_date);

CREATE INDEX idx_invoice_items_invoice_id
  ON invoice_items(invoice_id);

CREATE INDEX idx_invoice_items_product_service_id
  ON invoice_items(product_service_id);

CREATE INDEX idx_payments_invoice_id
  ON payments(invoice_id);

CREATE INDEX idx_payments_payment_date
  ON payments(payment_date);


COMMIT;