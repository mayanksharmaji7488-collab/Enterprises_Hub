"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteProductService = exports.updateProductService = exports.createProductService = exports.getProductServiceById = exports.listProductServices = void 0;
const db_1 = __importDefault(require("../db"));
const productServiceColumns = `
  id,
  item_code,
  name,
  description,
  item_type,
  unit,
  unit_price,
  tax_rate,
  status,
  created_at,
  updated_at
`;
const listProductServices = async () => {
    return db_1.default.query(`SELECT ${productServiceColumns}
     FROM products_services
     ORDER BY created_at DESC, id DESC`);
};
exports.listProductServices = listProductServices;
const getProductServiceById = async (id) => {
    return db_1.default.query(`SELECT ${productServiceColumns}
     FROM products_services
     WHERE id = $1`, [id]);
};
exports.getProductServiceById = getProductServiceById;
/**
 * Generate codes on the server so users cannot choose duplicate codes.
 * Products use PROD-001, PROD-002, ...; services use SERV-001, SERV-002, ...
 * A transaction-level advisory lock prevents concurrent creates of the
 * same item type from generating the same next code.
 */
const createProductService = async (productService) => {
    const client = await db_1.default.connect();
    const prefix = productService.item_type === "Product" ? "PROD" : "SERV";
    const lockKey = productService.item_type === "Product" ? 1 : 2;
    const codePattern = `^${prefix}-([0-9]+)$`;
    try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock($1, $2)", [73125, lockKey]);
        const sequenceResult = await client.query(`SELECT COALESCE(
         MAX(SUBSTRING(item_code FROM $1)::INTEGER),
         0
       ) AS max_code
       FROM products_services
       WHERE item_code ~ $2`, [codePattern, codePattern]);
        const nextNumber = Number(sequenceResult.rows[0]?.max_code ?? 0) + 1;
        const itemCode = `${prefix}-${String(nextNumber).padStart(3, "0")}`;
        const result = await client.query(`INSERT INTO products_services (
        item_code,
        name,
        description,
        item_type,
        unit,
        unit_price,
        tax_rate,
        status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING ${productServiceColumns}`, [
            itemCode,
            productService.name,
            productService.description,
            productService.item_type,
            productService.unit,
            productService.unit_price,
            productService.tax_rate,
            productService.status,
        ]);
        await client.query("COMMIT");
        return result;
    }
    catch (error) {
        await client.query("ROLLBACK");
        throw error;
    }
    finally {
        client.release();
    }
};
exports.createProductService = createProductService;
const updateProductService = async (id, productService) => {
    return db_1.default.query(`UPDATE products_services
     SET
       item_code = $1,
       name = $2,
       description = $3,
       item_type = $4,
       unit = $5,
       unit_price = $6,
       tax_rate = $7,
       status = $8,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $9
     RETURNING ${productServiceColumns}`, [
        productService.item_code,
        productService.name,
        productService.description,
        productService.item_type,
        productService.unit,
        productService.unit_price,
        productService.tax_rate,
        productService.status,
        id,
    ]);
};
exports.updateProductService = updateProductService;
const deleteProductService = async (id) => {
    return db_1.default.query(`DELETE FROM products_services
     WHERE id = $1
     RETURNING id`, [id]);
};
exports.deleteProductService = deleteProductService;
