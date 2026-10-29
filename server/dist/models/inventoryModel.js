"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.createStockMovement = exports.listInventoryMovements = exports.deleteSupplier = exports.updateSupplier = exports.createSupplier = exports.getSupplierById = exports.listSuppliers = exports.getInventoryItemByProductId = exports.deleteInventoryItem = exports.updateInventoryItem = exports.createInventoryItem = exports.listAvailableInventoryProducts = exports.getInventorySummary = exports.getInventoryItemById = exports.listInventoryItems = void 0;
const db_1 = __importDefault(require("../db"));
const supplierColumns = `
  id,
  supplier_code,
  name,
  email,
  phone,
  address,
  status,
  created_at,
  updated_at
`;
const inventoryItemSelect = `
  ii.id,
  ii.product_service_id,
  ii.current_stock,
  ii.reorder_level,
  ii.created_at,
  ii.updated_at,
  ps.item_code,
  ps.name,
  ps.description,
  ps.unit,
  ps.unit_price,
  ps.status AS product_status,
  CASE
    WHEN ii.reorder_level > 0
      AND ii.current_stock <= ii.reorder_level
    THEN true
    ELSE false
  END AS is_low_stock
`;
const movementSelect = `
  im.id,
  im.inventory_item_id,
  im.supplier_id,
  im.movement_type,
  im.quantity_change,
  im.previous_stock,
  im.new_stock,
  im.movement_date,
  im.reference_number,
  im.notes,
  im.created_at,
  ii.product_service_id,
  ps.item_code,
  ps.name AS product_name,
  ps.unit,
  suppliers.supplier_code,
  suppliers.name AS supplier_name
`;
const listInventoryItems = async () => {
    return db_1.default.query(`SELECT ${inventoryItemSelect}
     FROM inventory_items ii
     JOIN products_services ps
       ON ps.id = ii.product_service_id
     ORDER BY ps.name ASC, ii.id ASC`);
};
exports.listInventoryItems = listInventoryItems;
const getInventoryItemById = async (id) => {
    return db_1.default.query(`SELECT ${inventoryItemSelect}
     FROM inventory_items ii
     JOIN products_services ps
       ON ps.id = ii.product_service_id
     WHERE ii.id = $1`, [id]);
};
exports.getInventoryItemById = getInventoryItemById;
const getInventorySummary = async () => {
    return db_1.default.query(`SELECT
       COUNT(*)::int AS tracked_items,
       COUNT(*) FILTER (
         WHERE reorder_level > 0
           AND current_stock <= reorder_level
       )::int AS low_stock_items,
       COUNT(*) FILTER (
         WHERE current_stock = 0
       )::int AS out_of_stock_items,
       COALESCE(
         SUM(current_stock * products_services.unit_price),
         0
       ) AS stock_value
     FROM inventory_items
     JOIN products_services
       ON products_services.id = inventory_items.product_service_id`);
};
exports.getInventorySummary = getInventorySummary;
const listAvailableInventoryProducts = async () => {
    return db_1.default.query(`SELECT
       ps.id,
       ps.item_code,
       ps.name,
       ps.unit,
       ps.unit_price,
       ps.status,
       ii.id AS inventory_item_id
     FROM products_services ps
     LEFT JOIN inventory_items ii
       ON ii.product_service_id = ps.id
     WHERE ps.item_type = 'Product'
     ORDER BY ps.name ASC, ps.id ASC`);
};
exports.listAvailableInventoryProducts = listAvailableInventoryProducts;
const createInventoryItem = async (input) => {
    return db_1.default.query(`INSERT INTO inventory_items (
       product_service_id,
       reorder_level
     )
     SELECT id, $2
     FROM products_services
     WHERE id = $1
       AND item_type = 'Product'
     RETURNING id`, [input.product_service_id, input.reorder_level]);
};
exports.createInventoryItem = createInventoryItem;
const updateInventoryItem = async (id, reorderLevel) => {
    return db_1.default.query(`UPDATE inventory_items
     SET
       reorder_level = $1,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $2
     RETURNING id`, [reorderLevel, id]);
};
exports.updateInventoryItem = updateInventoryItem;
const deleteInventoryItem = async (id) => {
    return db_1.default.query(`DELETE FROM inventory_items
     WHERE id = $1
     RETURNING id, product_service_id`, [id]);
};
exports.deleteInventoryItem = deleteInventoryItem;
const getInventoryItemByProductId = async (productId) => {
    return db_1.default.query(`SELECT ${inventoryItemSelect}
     FROM inventory_items ii
     JOIN products_services ps
       ON ps.id = ii.product_service_id
     WHERE ii.product_service_id = $1`, [productId]);
};
exports.getInventoryItemByProductId = getInventoryItemByProductId;
const listSuppliers = async () => {
    return db_1.default.query(`SELECT ${supplierColumns}
     FROM suppliers
     ORDER BY name ASC, id ASC`);
};
exports.listSuppliers = listSuppliers;
const getSupplierById = async (id) => {
    return db_1.default.query(`SELECT ${supplierColumns}
     FROM suppliers
     WHERE id = $1`, [id]);
};
exports.getSupplierById = getSupplierById;
const createSupplier = async (input) => {
    return db_1.default.query(`INSERT INTO suppliers (
       supplier_code,
       name,
       email,
       phone,
       address,
       status
     )
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${supplierColumns}`, [
        input.supplier_code,
        input.name,
        input.email,
        input.phone,
        input.address,
        input.status,
    ]);
};
exports.createSupplier = createSupplier;
const updateSupplier = async (id, input) => {
    return db_1.default.query(`UPDATE suppliers
     SET
       supplier_code = $1,
       name = $2,
       email = $3,
       phone = $4,
       address = $5,
       status = $6,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $7
     RETURNING ${supplierColumns}`, [
        input.supplier_code,
        input.name,
        input.email,
        input.phone,
        input.address,
        input.status,
        id,
    ]);
};
exports.updateSupplier = updateSupplier;
const deleteSupplier = async (id) => {
    return db_1.default.query(`DELETE FROM suppliers
     WHERE id = $1
     RETURNING id`, [id]);
};
exports.deleteSupplier = deleteSupplier;
const listInventoryMovements = async () => {
    return db_1.default.query(`SELECT ${movementSelect}
     FROM inventory_movements im
     JOIN inventory_items ii
       ON ii.id = im.inventory_item_id
     JOIN products_services ps
       ON ps.id = ii.product_service_id
     LEFT JOIN suppliers
       ON suppliers.id = im.supplier_id
     ORDER BY im.movement_date DESC, im.id DESC
     LIMIT 100`);
};
exports.listInventoryMovements = listInventoryMovements;
const createStockMovement = async (input) => {
    const client = await db_1.default.connect();
    try {
        await client.query("BEGIN");
        const itemResult = await client.query(`SELECT id, current_stock
       FROM inventory_items
       WHERE id = $1
       FOR UPDATE`, [input.inventory_item_id]);
        if (itemResult.rows.length === 0) {
            const error = new Error("Inventory item not found.");
            error.code = "INVENTORY_ITEM_NOT_FOUND";
            throw error;
        }
        if (input.supplier_id !== null) {
            const supplierResult = await client.query(`SELECT id
         FROM suppliers
         WHERE id = $1`, [input.supplier_id]);
            if (supplierResult.rows.length === 0) {
                const error = new Error("Supplier not found.");
                error.code = "SUPPLIER_NOT_FOUND";
                throw error;
            }
        }
        const previousStock = Number(itemResult.rows[0].current_stock);
        const newStock = Number((previousStock + input.quantity_change).toFixed(2));
        if (newStock < 0) {
            const error = new Error("Stock-out quantity cannot exceed available stock.");
            error.code = "INSUFFICIENT_STOCK";
            throw error;
        }
        const movementResult = await client.query(`INSERT INTO inventory_movements (
         inventory_item_id,
         supplier_id,
         movement_type,
         quantity_change,
         previous_stock,
         new_stock,
         movement_date,
         reference_number,
         notes
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id`, [
            input.inventory_item_id,
            input.supplier_id,
            input.movement_type,
            input.quantity_change,
            previousStock,
            newStock,
            input.movement_date,
            input.reference_number,
            input.notes,
        ]);
        await client.query(`UPDATE inventory_items
       SET
         current_stock = $1,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`, [newStock, input.inventory_item_id]);
        await client.query("COMMIT");
        return movementResult;
    }
    catch (error) {
        await client.query("ROLLBACK");
        throw error;
    }
    finally {
        client.release();
    }
};
exports.createStockMovement = createStockMovement;
