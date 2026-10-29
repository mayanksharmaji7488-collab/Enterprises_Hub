"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.deletePayment = exports.updatePayment = exports.createPayment = exports.listPaymentsByInvoice = exports.getPaymentById = exports.listPayments = void 0;
const db_1 = __importDefault(require("../db"));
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
const recalculateInvoicePaymentSummary = async (client, invoiceId) => {
    const invoiceResult = await client.query(`SELECT id, total_amount, status
     FROM invoices
     WHERE id = $1
     FOR UPDATE`, [invoiceId]);
    if (invoiceResult.rows.length === 0) {
        const error = new Error("Invoice not found.");
        error.code = "INVOICE_NOT_FOUND";
        throw error;
    }
    const paymentTotalResult = await client.query(`SELECT COALESCE(SUM(amount), 0) AS paid_amount
     FROM payments
     WHERE invoice_id = $1`, [invoiceId]);
    const invoice = invoiceResult.rows[0];
    const totalAmount = Number(invoice.total_amount);
    const paidAmount = Number(paymentTotalResult.rows[0].paid_amount);
    const outstandingAmount = totalAmount - paidAmount;
    let status = invoice.status;
    if (totalAmount > 0 && outstandingAmount === 0) {
        status = "Paid";
    }
    else if (paidAmount > 0) {
        status = "Partially Paid";
    }
    else if (status === "Paid" ||
        status === "Partially Paid") {
        status = "Sent";
    }
    await client.query(`UPDATE invoices
     SET
       paid_amount = $1,
       outstanding_amount = $2,
       status = $3,
       updated_at = CURRENT_TIMESTAMP
     WHERE id = $4`, [
        paidAmount,
        outstandingAmount,
        status,
        invoiceId,
    ]);
};
const listPayments = async () => {
    return db_1.default.query(`SELECT ${paymentColumns}
     FROM payments
     ORDER BY payment_date DESC, id DESC`);
};
exports.listPayments = listPayments;
const getPaymentById = async (id) => {
    return db_1.default.query(`SELECT ${paymentColumns}
     FROM payments
     WHERE id = $1`, [id]);
};
exports.getPaymentById = getPaymentById;
const listPaymentsByInvoice = async (invoiceId) => {
    return db_1.default.query(`SELECT ${paymentColumns}
     FROM payments
     WHERE invoice_id = $1
     ORDER BY payment_date DESC, id DESC`, [invoiceId]);
};
exports.listPaymentsByInvoice = listPaymentsByInvoice;
const createPayment = async (payment) => {
    const client = await db_1.default.connect();
    try {
        await client.query("BEGIN");
        const invoiceResult = await client.query(`SELECT
         id,
         total_amount,
         paid_amount,
         outstanding_amount,
         status
       FROM invoices
       WHERE id = $1
       FOR UPDATE`, [payment.invoice_id]);
        if (invoiceResult.rows.length === 0) {
            const error = new Error("Invoice not found.");
            error.code = "INVOICE_NOT_FOUND";
            throw error;
        }
        const invoice = invoiceResult.rows[0];
        const outstandingAmount = Number(invoice.outstanding_amount);
        if (payment.amount > outstandingAmount) {
            const error = new Error("Payment amount cannot exceed outstanding amount.");
            error.code = "PAYMENT_EXCEEDS_OUTSTANDING";
            throw error;
        }
        const paymentResult = await client.query(`INSERT INTO payments (
        invoice_id,
        payment_date,
        amount,
        payment_method,
        reference_number,
        notes
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING ${paymentColumns}`, [
            payment.invoice_id,
            payment.payment_date,
            payment.amount,
            payment.payment_method,
            payment.reference_number,
            payment.notes,
        ]);
        await recalculateInvoicePaymentSummary(client, payment.invoice_id);
        await client.query("COMMIT");
        return paymentResult;
    }
    catch (error) {
        await client.query("ROLLBACK");
        throw error;
    }
    finally {
        client.release();
    }
};
exports.createPayment = createPayment;
const updatePayment = async (id, payment) => {
    const client = await db_1.default.connect();
    try {
        await client.query("BEGIN");
        const existingResult = await client.query(`SELECT ${paymentColumns}
       FROM payments
       WHERE id = $1
       FOR UPDATE`, [id]);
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
        const invoicesResult = await client.query(`SELECT id, total_amount
       FROM invoices
       WHERE id = ANY($1::int[])
       ORDER BY id
       FOR UPDATE`, [invoiceIds]);
        const targetInvoice = invoicesResult.rows.find((invoice) => invoice.id === payment.invoice_id);
        if (!targetInvoice) {
            const error = new Error("Invoice not found.");
            error.code = "INVOICE_NOT_FOUND";
            throw error;
        }
        const otherPaymentsResult = await client.query(`SELECT COALESCE(SUM(amount), 0) AS paid_amount
       FROM payments
       WHERE invoice_id = $1
         AND id <> $2`, [payment.invoice_id, id]);
        const availableAmount = Number(targetInvoice.total_amount) -
            Number(otherPaymentsResult.rows[0].paid_amount);
        if (payment.amount > availableAmount) {
            const error = new Error("Payment amount cannot exceed outstanding amount.");
            error.code = "PAYMENT_EXCEEDS_OUTSTANDING";
            throw error;
        }
        const paymentResult = await client.query(`UPDATE payments
       SET
         invoice_id = $1,
         payment_date = $2,
         amount = $3,
         payment_method = $4,
         reference_number = $5,
         notes = $6,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = $7
       RETURNING ${paymentColumns}`, [
            payment.invoice_id,
            payment.payment_date,
            payment.amount,
            payment.payment_method,
            payment.reference_number,
            payment.notes,
            id,
        ]);
        for (const invoiceId of invoiceIds) {
            await recalculateInvoicePaymentSummary(client, invoiceId);
        }
        await client.query("COMMIT");
        return paymentResult;
    }
    catch (error) {
        await client.query("ROLLBACK");
        throw error;
    }
    finally {
        client.release();
    }
};
exports.updatePayment = updatePayment;
const deletePayment = async (id) => {
    const client = await db_1.default.connect();
    try {
        await client.query("BEGIN");
        const existingResult = await client.query(`SELECT id, invoice_id
       FROM payments
       WHERE id = $1
       FOR UPDATE`, [id]);
        if (existingResult.rows.length === 0) {
            await client.query("COMMIT");
            return existingResult;
        }
        const invoiceId = Number(existingResult.rows[0].invoice_id);
        const result = await client.query(`DELETE FROM payments
       WHERE id = $1
       RETURNING id`, [id]);
        await recalculateInvoicePaymentSummary(client, invoiceId);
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
exports.deletePayment = deletePayment;
