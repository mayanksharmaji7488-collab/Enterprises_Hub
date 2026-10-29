import pool from "../db";

type QueryExecutor = Pick<typeof pool, "query">;

export interface InvoiceItemInput {
  invoice_id: number;
  product_service_id: number | null;
  item_name: string;
  description: string | null;
  quantity: number;
  unit_price: number;
  discount_amount: number;
  tax_rate: number;
  tax_amount: number;
  line_total: number;
}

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

export const listInvoiceItems = async () => {
  return pool.query(
    `SELECT ${invoiceItemColumns}
     FROM invoice_items
     ORDER BY created_at ASC, id ASC`
  );
};

export const getInvoiceItemById = async (id: number) => {
  return pool.query(
    `SELECT ${invoiceItemColumns}
     FROM invoice_items
     WHERE id = $1`,
    [id]
  );
};

export const getInvoiceItemsByInvoiceId = async (
  invoiceId: number
) => {
  return pool.query(
    `SELECT ${invoiceItemColumns}
     FROM invoice_items
     WHERE invoice_id = $1
     ORDER BY created_at ASC, id ASC`,
    [invoiceId]
  );
};

export const createInvoiceItem = async (
  item: InvoiceItemInput,
  executor: QueryExecutor = pool,
) => {
  return executor.query(
    `INSERT INTO invoice_items (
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
    RETURNING ${invoiceItemColumns}`,
    [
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
    ]
  );
};

export const updateInvoiceItem = async (
  id: number,
  item: InvoiceItemInput,
  executor: QueryExecutor = pool,
) => {
  return executor.query(
    `UPDATE invoice_items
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
     RETURNING ${invoiceItemColumns}`,
    [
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
    ]
  );
};

export const deleteInvoiceItem = async (
  id: number,
  executor: QueryExecutor = pool,
) => {
  return executor.query(
    `DELETE FROM invoice_items
     WHERE id = $1
     RETURNING id`,
    [id]
  );
};
