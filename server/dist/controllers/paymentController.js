"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.remove = exports.update = exports.create = exports.getByInvoice = exports.getById = exports.list = void 0;
const paymentModel_1 = require("../models/paymentModel");
const isValidId = (value) => {
    if (Array.isArray(value)) {
        return false;
    }
    const id = Number(value);
    return Number.isInteger(id) && id > 0;
};
const isValidPaymentMethod = (value) => {
    return (value === "Cash" ||
        value === "Bank Transfer" ||
        value === "UPI" ||
        value === "Card" ||
        value === "Cheque" ||
        value === "Other");
};
const normalizeNullableString = (value) => {
    if (value === undefined || value === null) {
        return null;
    }
    const normalized = String(value).trim();
    return normalized === "" ? null : normalized;
};
/* =========================================================
   LIST PAYMENTS
   ========================================================= */
const list = async (_req, res) => {
    try {
        const result = await (0, paymentModel_1.listPayments)();
        return res.json({
            success: true,
            payments: result.rows,
        });
    }
    catch (error) {
        console.error("List payments error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch payments.",
        });
    }
};
exports.list = list;
/* =========================================================
   GET PAYMENT
   ========================================================= */
const getById = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment ID.",
            });
        }
        const id = Number(req.params.id);
        const result = await (0, paymentModel_1.getPaymentById)(id);
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Payment not found.",
            });
        }
        return res.json({
            success: true,
            payment: result.rows[0],
        });
    }
    catch (error) {
        console.error("Get payment error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch payment.",
        });
    }
};
exports.getById = getById;
/* =========================================================
   GET PAYMENTS BY INVOICE
   ========================================================= */
const getByInvoice = async (req, res) => {
    try {
        if (!isValidId(req.params.invoiceId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid invoice ID.",
            });
        }
        const invoiceId = Number(req.params.invoiceId);
        const result = await (0, paymentModel_1.listPaymentsByInvoice)(invoiceId);
        return res.json({
            success: true,
            payments: result.rows,
        });
    }
    catch (error) {
        console.error("Get invoice payments error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch invoice payments.",
        });
    }
};
exports.getByInvoice = getByInvoice;
/* =========================================================
   CREATE PAYMENT
   ========================================================= */
const create = async (req, res) => {
    try {
        const { invoice_id, payment_date, amount, payment_method, reference_number, notes, } = req.body;
        if (!Number.isInteger(Number(invoice_id)) ||
            Number(invoice_id) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid invoice ID is required.",
            });
        }
        const numericAmount = Number(amount);
        if (!Number.isFinite(numericAmount) ||
            numericAmount <= 0) {
            return res.status(400).json({
                success: false,
                message: "Payment amount must be greater than zero.",
            });
        }
        if (!isValidPaymentMethod(payment_method)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method.",
            });
        }
        if (typeof payment_date !== "string" ||
            payment_date.trim() === "") {
            return res.status(400).json({
                success: false,
                message: "Payment date is required.",
            });
        }
        const result = await (0, paymentModel_1.createPayment)({
            invoice_id: Number(invoice_id),
            payment_date: payment_date.trim(),
            amount: numericAmount,
            payment_method,
            reference_number: normalizeNullableString(reference_number),
            notes: normalizeNullableString(notes),
        });
        return res.status(201).json({
            success: true,
            message: "Payment created successfully.",
            payment: result.rows[0],
        });
    }
    catch (error) {
        console.error("Create payment error:", error);
        if (error?.code === "INVOICE_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Invoice not found.",
            });
        }
        if (error?.code ===
            "PAYMENT_EXCEEDS_OUTSTANDING") {
            return res.status(400).json({
                success: false,
                message: "Payment amount cannot exceed outstanding amount.",
            });
        }
        return res.status(500).json({
            success: false,
            message: "Failed to create payment.",
        });
    }
};
exports.create = create;
/* =========================================================
   UPDATE PAYMENT
   ========================================================= */
const update = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment ID.",
            });
        }
        const id = Number(req.params.id);
        const { invoice_id, payment_date, amount, payment_method, reference_number, notes, } = req.body;
        if (!Number.isInteger(Number(invoice_id)) ||
            Number(invoice_id) <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid invoice ID is required.",
            });
        }
        const numericAmount = Number(amount);
        if (!Number.isFinite(numericAmount) ||
            numericAmount <= 0) {
            return res.status(400).json({
                success: false,
                message: "Payment amount must be greater than zero.",
            });
        }
        if (!isValidPaymentMethod(payment_method)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment method.",
            });
        }
        if (typeof payment_date !== "string" ||
            payment_date.trim() === "") {
            return res.status(400).json({
                success: false,
                message: "Payment date is required.",
            });
        }
        const existing = await (0, paymentModel_1.getPaymentById)(id);
        if (existing.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Payment not found.",
            });
        }
        const result = await (0, paymentModel_1.updatePayment)(id, {
            invoice_id: Number(invoice_id),
            payment_date: payment_date.trim(),
            amount: numericAmount,
            payment_method,
            reference_number: normalizeNullableString(reference_number),
            notes: normalizeNullableString(notes),
        });
        return res.json({
            success: true,
            message: "Payment updated successfully.",
            payment: result.rows[0],
        });
    }
    catch (error) {
        console.error("Update payment error:", error);
        if (error?.code === "INVOICE_NOT_FOUND") {
            return res.status(404).json({
                success: false,
                message: "Invoice not found.",
            });
        }
        if (error?.code ===
            "PAYMENT_EXCEEDS_OUTSTANDING") {
            return res.status(400).json({
                success: false,
                message: "Payment amount cannot exceed outstanding amount.",
            });
        }
        return res.status(500).json({
            success: false,
            message: "Failed to update payment.",
        });
    }
};
exports.update = update;
/* =========================================================
   DELETE PAYMENT
   ========================================================= */
const remove = async (req, res) => {
    try {
        if (!isValidId(req.params.id)) {
            return res.status(400).json({
                success: false,
                message: "Invalid payment ID.",
            });
        }
        const id = Number(req.params.id);
        const result = await (0, paymentModel_1.deletePayment)(id);
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Payment not found.",
            });
        }
        return res.json({
            success: true,
            message: "Payment deleted successfully.",
        });
    }
    catch (error) {
        console.error("Delete payment error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to delete payment.",
        });
    }
};
exports.remove = remove;
