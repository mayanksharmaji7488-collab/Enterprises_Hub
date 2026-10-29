BEGIN;

CREATE TABLE IF NOT EXISTS suppliers (
  id SERIAL PRIMARY KEY,
  supplier_code VARCHAR(50) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(150),
  phone VARCHAR(30),
  address TEXT,
  status VARCHAR(20) NOT NULL DEFAULT 'Active'
    CHECK (status IN ('Active', 'Inactive')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory_items (
  id SERIAL PRIMARY KEY,
  product_service_id INTEGER NOT NULL UNIQUE
    REFERENCES products_services(id)
    ON DELETE RESTRICT,
  current_stock NUMERIC(12,2) NOT NULL DEFAULT 0
    CHECK (current_stock >= 0),
  reorder_level NUMERIC(12,2) NOT NULL DEFAULT 0
    CHECK (reorder_level >= 0),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS inventory_movements (
  id SERIAL PRIMARY KEY,
  inventory_item_id INTEGER NOT NULL
    REFERENCES inventory_items(id)
    ON DELETE CASCADE,
  supplier_id INTEGER
    REFERENCES suppliers(id)
    ON DELETE SET NULL,
  movement_type VARCHAR(20) NOT NULL
    CHECK (movement_type IN ('Stock In', 'Stock Out', 'Adjustment')),
  quantity_change NUMERIC(12,2) NOT NULL
    CHECK (quantity_change <> 0),
  previous_stock NUMERIC(12,2) NOT NULL
    CHECK (previous_stock >= 0),
  new_stock NUMERIC(12,2) NOT NULL
    CHECK (new_stock >= 0),
  movement_date DATE NOT NULL DEFAULT CURRENT_DATE,
  reference_number VARCHAR(100),
  notes TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_inventory_items_product_service_id
  ON inventory_items(product_service_id);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_inventory_item_id
  ON inventory_movements(inventory_item_id);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_supplier_id
  ON inventory_movements(supplier_id);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_movement_date
  ON inventory_movements(movement_date DESC);

COMMIT;
