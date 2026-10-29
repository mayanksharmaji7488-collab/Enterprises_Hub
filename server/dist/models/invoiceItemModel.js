"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteInvoiceItem = exports.updateInvoiceItem = exports.createInvoiceItem = exports.getInvoiceItemsByInvoiceId = exports.getInvoiceItemById = exports.listInvoiceItems = void 0;
const db_1 = __importDefault(require("../db"));
const invoiceItemColumns = `
  id,
  invoice_id,
  product_service_id,
  item_name,
  description,
  quantity,
  unit_price,
  discount_amount,
  tax_rate,
  tax_amount,
  line_total,
  created_at
`;
const listInvoiceItems = async () => {
    return db_1.default.query(`SELECT ${invoiceItemColumns}
     FROM invoice_items
     ORDER BY created_at ASC, id ASC`);
};
exports.listInvoiceItems = listInvoiceItems;
const getInvoiceItemById = async (id) => {
    return db_1.default.query(`SELECT ${invoiceItemColumns}
     FROM invoice_items
     WHERE id = $1`, [id]);
};
exports.getInvoiceItemById = getInvoiceItemById;
const getInvoiceItemsByInvoiceId = async (invoiceId) => {
    return db_1.default.query(`SELECT ${invoiceItemColumns}
     FROM invoice_items
     WHERE invoice_id = $1
     ORDER BY created_at ASC, id ASC`, [invoiceId]);
};
exports.getInvoiceItemsByInvoiceId = getInvoiceItemsByInvoiceId;
const createInvoiceItem = async (item, executor = db_1.default) => {
    return executor.query(`INSERT INTO invoice_items (
      invoice_id,
      product_service_id,
      item_name,
      description,
      quantity,
      unit_price,
      discount_amount,
      tax_rate,
      tax_amount,
      line_total
    )
    VALUES (
      $1, $2, $3, $4, $5,
      $6, $7, $8, $9, $10
    )
    RETURNING ${invoiceItemColumns}`, [
        item.invoice_id,
        item.product_service_id,
        item.item_name,
        item.description,
        item.quantity,
        item.unit_price,
        item.discount_amount,
        item.tax_rate,
        item.tax_amount,
        item.line_total,
    ]);
};
exports.createInvoiceItem = createInvoiceItem;
const updateInvoiceItem = async (id, item, executor = db_1.default) => {
    return executor.query(`UPDATE invoice_items
     SET
       invoice_id = $1,
       product_service_id = $2,
       item_name = $3,
       description = $4,
       quantity = $5,
       unit_price = $6,
       discount_amount = $7,
       tax_rate = $8,
       tax_amount = $9,
       line_total = $10
     WHERE id = $11
     RETURNING ${invoiceItemColumns}`, [
        item.invoice_id,
        item.product_service_id,
        item.item_name,
        item.description,
        item.quantity,
        item.unit_price,
        item.discount_amount,
        item.tax_rate,
        item.tax_amount,
        item.line_total,
        id,
    ]);
};
exports.updateInvoiceItem = updateInvoiceItem;
const deleteInvoiceItem = async (id, executor = db_1.default) => {
    return executor.query(`DELETE FROM invoice_items
     WHERE id = $1
     RETURNING id`, [id]);
};
exports.deleteInvoiceItem = deleteInvoiceItem;
