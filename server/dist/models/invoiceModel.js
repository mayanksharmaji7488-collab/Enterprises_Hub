"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.recalculateInvoiceTotals = exports.deleteInvoice = exports.updateInvoice = exports.createInvoice = exports.getInvoiceById = exports.listInvoices = void 0;
const db_1 = __importDefault(require("../db"));
const invoiceColumns = `
  id,
  invoice_number,
  customer_id,
  invoice_date,
  due_date,
  status,
  subtotal,
  discount_amount,
  tax_amount,
  total_amount,
  paid_amount,
  outstanding_amount,
  notes,
  created_at,
  updated_at
`;
const listInvoices = async () => {
    return db_1.default.query(`SELECT ${invoiceColumns}
     FROM invoices
     ORDER BY created_at DESC, id DESC`);
};
exports.listInvoices = listInvoices;
const getInvoiceById = async (id) => {
    return db_1.default.query(`SELECT ${invoiceColumns}
     FROM invoices
     WHERE id = $1`, [id]);
};
exports.getInvoiceById = getInvoiceById;
const INVOICE_IDENTIFIER_LOCK = 51049031;
const insertInvoice = async (executor, invoice) => executor.query(`INSERT INTO invoices (
      invoice_number,
      customer_id,
      invoice_date,
      due_date,
      status,
      subtotal,
      discount_amount,
      tax_amount,
      total_amount,
      paid_amount,
      outstanding_amount,
      notes
    )
    VALUES (
      $1, $2, $3, $4, $5, $6,
      $7, $8, $9, $10, $11, $12
    )
    RETURNING ${invoiceColumns}`, [
    invoice.invoice_number,
    invoice.customer_id,
    invoice.invoice_date,
    invoice.due_date,
    invoice.status,
    invoice.subtotal,
    invoice.discount_amount,
    invoice.tax_amount,
    invoice.total_amount,
    invoice.paid_amount,
    invoice.outstanding_amount,
    invoice.notes,
]);
const createInvoice = async (invoice) => {
    const client = await db_1.default.connect();
    try {
        await client.query("BEGIN");
        await client.query("SELECT pg_advisory_xact_lock($1)", [INVOICE_IDENTIFIER_LOCK]);
        const suffixResult = await client.query(`SELECT COALESCE(MAX((regexp_match(invoice_number, $1))[1]::integer), 0) AS max_suffix
       FROM invoices
       WHERE invoice_number ~ $1`, ["^INV-([0-9]+)$"]);
        const invoiceNumber = `INV-${String(Number(suffixResult.rows[0]?.max_suffix || 0) + 1).padStart(3, "0")}`;
        const result = await insertInvoice(client, { ...invoice, invoice_number: invoiceNumber });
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
exports.createInvoice = createInvoice;
const updateInvoice = async (id, invoice) => {
    return db_1.default.query(`UPDATE invoices
     SET
       invoice_number = $1,
       customer_id = $2,
       invoice_date = $3,
       due_date = $4,
       status = $5,
       subtotal = $6,
       discount_amount = $7,
       tax_amount = $8,
       total_amount = $9,
       paid_amount = $10,
       outstanding_amount = $11,
       notes = $12,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $13
     RETURNING ${invoiceColumns}`, [
        invoice.invoice_number,
        invoice.customer_id,
        invoice.invoice_date,
        invoice.due_date,
        invoice.status,
        invoice.subtotal,
        invoice.discount_amount,
        invoice.tax_amount,
        invoice.total_amount,
        invoice.paid_amount,
        invoice.outstanding_amount,
        invoice.notes,
        id,
    ]);
};
exports.updateInvoice = updateInvoice;
const deleteInvoice = async (id) => {
    return db_1.default.query(`DELETE FROM invoices
     WHERE id = $1
     RETURNING id`, [id]);
};
exports.deleteInvoice = deleteInvoice;
const recalculateInvoiceTotals = async (invoiceId, executor = db_1.default) => {
    return executor.query(`WITH totals AS (
      SELECT
        COALESCE(SUM(quantity * unit_price), 0) AS subtotal,
        COALESCE(SUM(discount_amount), 0) AS discount_amount,
        COALESCE(SUM(tax_amount), 0) AS tax_amount
      FROM invoice_items
      WHERE invoice_id = $1
    )
    UPDATE invoices
    SET
      subtotal = totals.subtotal,
      discount_amount = totals.discount_amount,
      tax_amount = totals.tax_amount,
      total_amount =
        totals.subtotal
        - totals.discount_amount
        + totals.tax_amount,
      outstanding_amount =
        (
          totals.subtotal
          - totals.discount_amount
          + totals.tax_amount
        ) - paid_amount,
      updated_at = CURRENT_TIMESTAMP
    FROM totals
    WHERE invoices.id = $1
    RETURNING
      invoices.id,
      invoices.invoice_number,
      invoices.customer_id,
      invoices.invoice_date,
      invoices.due_date,
      invoices.status,
      invoices.subtotal,
      invoices.discount_amount,
      invoices.tax_amount,
      invoices.total_amount,
      invoices.paid_amount,
      invoices.outstanding_amount,
      invoices.notes,
      invoices.created_at,
      invoices.updated_at`, [invoiceId]);
};
exports.recalculateInvoiceTotals = recalculateInvoiceTotals;
