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
const createProductService = async (productService) => {
    return db_1.default.query(`INSERT INTO products_services (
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
        productService.item_code,
        productService.name,
        productService.description,
        productService.item_type,
        productService.unit,
        productService.unit_price,
        productService.tax_rate,
        productService.status,
    ]);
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
