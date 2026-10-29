import pool from "../db";
import type { PoolClient } from "pg";

export type PaymentMethod =
  | "Cash"
  | "Bank Transfer"
  | "UPI"
  | "Card"
  | "Cheque"
  | "Other";

export interface PaymentInput {
  invoice_id: number;
  payment_date: string;
  amount: number;
  payment_method: PaymentMethod;
  reference_number: string | null;
  notes: string | null;
}

const paymentColumns = `
  id,
  invoice_id,
  payment_date,
  amount,
  payment_method,
  reference_number,
  notes,
  created_at,
  updated_at
`;

const recalculateInvoicePaymentSummary = async (
  client: PoolClient,
  invoiceId: number
) => {
  const invoiceResult = await client.query(
    `SELECT id, total_amount, status
     FROM invoices
     WHERE id = $1
     FOR UPDATE`,
    [invoiceId]
  );

  if (invoiceResult.rows.length === 0) {
    const error: any = new Error("Invoice not found.");
    error.code = "INVOICE_NOT_FOUND";
    throw error;
  }

  const paymentTotalResult = await client.query(
    `SELECT COALESCE(SUM(amount), 0) AS paid_amount
     FROM payments
     WHERE invoice_id = $1`,
    [invoiceId]
  );

  const invoice = invoiceResult.rows[0];
  const totalAmount = Number(invoice.total_amount);
  const paidAmount = Number(
    paymentTotalResult.rows[0].paid_amount
  );
  const outstandingAmount = totalAmount - paidAmount;

  let status = invoice.status;

  if (totalAmount > 0 && outstandingAmount === 0) {
    status = "Paid";
  } else if (paidAmount > 0) {
    status = "Partially Paid";
  } else if (
    status === "Paid" ||
    status === "Partially Paid"
  ) {
    status = "Sent";
  }

  await client.query(
    `UPDATE invoices
     SET
       paid_amount = $1,
       outstanding_amount = $2,
       status = $3,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $4`,
    [
      paidAmount,
      outstandingAmount,
      status,
      invoiceId,
    ]
  );
};

export const listPayments = async () => {
  return pool.query(
    `SELECT ${paymentColumns}
     FROM payments
     ORDER BY payment_date DESC, id DESC`
  );
};

export const getPaymentById = async (id: number) => {
  return pool.query(
    `SELECT ${paymentColumns}
     FROM payments
     WHERE id = $1`,
    [id]
  );
};

export const listPaymentsByInvoice = async (
  invoiceId: number
) => {
  return pool.query(
    `SELECT ${paymentColumns}
     FROM payments
     WHERE invoice_id = $1
     ORDER BY payment_date DESC, id DESC`,
    [invoiceId]
  );
};

export const createPayment = async (
  payment: PaymentInput
) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const invoiceResult = await client.query(
      `SELECT
         id,
         total_amount,
         paid_amount,
         outstanding_amount,
         status
       FROM invoices
       WHERE id = $1
       FOR UPDATE`,
      [payment.invoice_id]
    );

    if (invoiceResult.rows.length === 0) {
      const error: any = new Error("Invoice not found.");
      error.code = "INVOICE_NOT_FOUND";
      throw error;
    }

    const invoice = invoiceResult.rows[0];

    const outstandingAmount = Number(
      invoice.outstanding_amount
    );

    if (payment.amount > outstandingAmount) {
      const error: any = new Error(
        "Payment amount cannot exceed outstanding amount."
      );
      error.code = "PAYMENT_EXCEEDS_OUTSTANDING";
      throw error;
    }

    const paymentResult = await client.query(
      `INSERT INTO payments (
        invoice_id,
        payment_date,
        amount,
        payment_method,
        reference_number,
        notes
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING ${paymentColumns}`,
      [
        payment.invoice_id,
        payment.payment_date,
        payment.amount,
        payment.payment_method,
        payment.reference_number,
        payment.notes,
      ]
    );

    await recalculateInvoicePaymentSummary(
      client,
      payment.invoice_id
    );

    await client.query("COMMIT");

    return paymentResult;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const updatePayment = async (
  id: number,
  payment: PaymentInput
) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existingResult = await client.query(
      `SELECT ${paymentColumns}
       FROM payments
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );

    if (existingResult.rows.length === 0) {
      await client.query("COMMIT");
      return existingResult;
    }

    const existingPayment = existingResult.rows[0];
    const invoiceIds = [
      ...new Set([
        Number(existingPayment.invoice_id),
        payment.invoice_id,
      ]),
    ].sort((first, second) => first - second);

    const invoicesResult = await client.query(
      `SELECT id, total_amount
       FROM invoices
       WHERE id = ANY($1::int[])
       ORDER BY id
       FOR UPDATE`,
      [invoiceIds]
    );

    const targetInvoice = invoicesResult.rows.find(
      (invoice) => invoice.id === payment.invoice_id
    );

    if (!targetInvoice) {
      const error: any = new Error("Invoice not found.");
      error.code = "INVOICE_NOT_FOUND";
      throw error;
    }

    const otherPaymentsResult = await client.query(
      `SELECT COALESCE(SUM(amount), 0) AS paid_amount
       FROM payments
       WHERE invoice_id = $1
         AND id <> $2`,
      [payment.invoice_id, id]
    );

    const availableAmount =
      Number(targetInvoice.total_amount) -
      Number(otherPaymentsResult.rows[0].paid_amount);

    if (payment.amount > availableAmount) {
      const error: any = new Error(
        "Payment amount cannot exceed outstanding amount."
      );
      error.code = "PAYMENT_EXCEEDS_OUTSTANDING";
      throw error;
    }

    const paymentResult = await client.query(
      `UPDATE payments
       SET
         invoice_id = $1,
         payment_date = $2,
         amount = $3,
         payment_method = $4,
         reference_number = $5,
         notes = $6,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $7
       RETURNING ${paymentColumns}`,
      [
        payment.invoice_id,
        payment.payment_date,
        payment.amount,
        payment.payment_method,
        payment.reference_number,
        payment.notes,
        id,
      ]
    );

    for (const invoiceId of invoiceIds) {
      await recalculateInvoicePaymentSummary(
        client,
        invoiceId
      );
    }

    await client.query("COMMIT");

    return paymentResult;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};

export const deletePayment = async (id: number) => {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const existingResult = await client.query(
      `SELECT id, invoice_id
       FROM payments
       WHERE id = $1
       FOR UPDATE`,
      [id]
    );

    if (existingResult.rows.length === 0) {
      await client.query("COMMIT");
      return existingResult;
    }

    const invoiceId = Number(
      existingResult.rows[0].invoice_id
    );

    const result = await client.query(
      `DELETE FROM payments
       WHERE id = $1
       RETURNING id`,
      [id]
    );

    await recalculateInvoicePaymentSummary(
      client,
      invoiceId
    );

    await client.query("COMMIT");

    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
};
