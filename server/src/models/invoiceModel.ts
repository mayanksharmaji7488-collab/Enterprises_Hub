import pool from "../db";
import type { PoolClient } from "pg";

type QueryExecutor = Pick<typeof pool, "query">;

export type InvoiceStatus =
  | "Draft"
  | "Sent"
  | "Partially Paid"
  | "Paid"
  | "Overdue"
  | "Cancelled";

export interface InvoiceInput {
  invoice_number: string;
  customer_id: number;
  invoice_date: string;
  due_date: string | null;
  status: InvoiceStatus;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  total_amount: number;
  paid_amount: number;
  outstanding_amount: number;
  notes: string | null;
}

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

export const listInvoices = async () => {
  return pool.query(
    `SELECT ${invoiceColumns}
     FROM invoices
     ORDER BY created_at DESC, id DESC`
  );
};

export const getInvoiceById = async (id: number) => {
  return pool.query(
    `SELECT ${invoiceColumns}
     FROM invoices
     WHERE id = $1`,
    [id]
  );
};

const INVOICE_IDENTIFIER_LOCK = 51049031;

const insertInvoice = async (
  executor: PoolClient,
  invoice: InvoiceInput,
) =>
  executor.query(
    `INSERT INTO invoices (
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
    RETURNING ${invoiceColumns}`,
    [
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
    ]
  );

export const createInvoice = async (
  invoice: Omit<InvoiceInput, "invoice_number">
) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock($1)", [INVOICE_IDENTIFIER_LOCK]);
    const suffixResult = await client.query<{ max_suffix: string | number }>(
      `SELECT COALESCE(MAX((regexp_match(invoice_number, $1))[1]::integer), 0) AS max_suffix
       FROM invoices
       WHERE invoice_number ~ $1`,
      ["^INV-([0-9]+)$"],
    );
    const invoiceNumber = `INV-${String(Number(suffixResult.rows[0]?.max_suffix || 0) + 1).padStart(3, "0")}`;
    const result = await insertInvoice(client, { ...invoice, invoice_number: invoiceNumber });
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const updateInvoice = async (
  id: number,
  invoice: InvoiceInput
) => {
  return pool.query(
    `UPDATE invoices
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
     RETURNING ${invoiceColumns}`,
    [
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
    ]
  );
};

export const deleteInvoice = async (id: number) => {
  return pool.query(
    `DELETE FROM invoices
     WHERE id = $1
     RETURNING id`,
    [id]
  );
};

export const recalculateInvoiceTotals = async (
  invoiceId: number,
  executor: QueryExecutor = pool,
) => {
  return executor.query(
    `WITH totals AS (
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
      invoices.updated_at`,
    [invoiceId]
  );
};
