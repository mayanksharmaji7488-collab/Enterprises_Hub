import { Request, Response } from "express";

import {
  createInvoice as createInvoiceModel,
  deleteInvoice as deleteInvoiceModel,
  getInvoiceById,
  listInvoices,
  updateInvoice as updateInvoiceModel,
  InvoiceStatus,
} from "../models/invoiceModel";

const isValidId = (value: string | string[]) => {
  if (Array.isArray(value)) {
    return false;
  }

  const id = Number(value);

  return Number.isInteger(id) && id > 0;
};

const isValidStatus = (
  value: unknown
): value is InvoiceStatus => {
  return (
    value === "Draft" ||
    value === "Sent" ||
    value === "Partially Paid" ||
    value === "Paid" ||
    value === "Overdue" ||
    value === "Cancelled"
  );
};

const normalizeNullableString = (
  value: unknown
): string | null => {
  if (value === undefined || value === null) {
    return null;
  }

  const normalized = String(value).trim();

  return normalized === "" ? null : normalized;
};

const isValidNumber = (value: unknown) => {
  const number = Number(value);

  return Number.isFinite(number);
};

const isNonNegativeNumber = (value: unknown) => {
  const number = Number(value);

  return Number.isFinite(number) && number >= 0;
};

const isValidDate = (value: unknown) => {
  if (typeof value !== "string" || value.trim() === "") {
    return false;
  }

  const date = new Date(value);

  return !Number.isNaN(date.getTime());
};

const isDueDateValid = (
  invoiceDate: string,
  dueDate: string | null
) => {
  if (dueDate === null) {
    return true;
  }

  return dueDate >= invoiceDate;
};

/* =========================================================
   LIST INVOICES
   ========================================================= */

export const list = async (
  _req: Request,
  res: Response
) => {
  try {
    const result = await listInvoices();

    return res.json({
      success: true,
      invoices: result.rows,
    });
  } catch (error) {
    console.error("List invoices error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch invoices.",
    });
  }
};

/* =========================================================
   GET INVOICE
   ========================================================= */

export const getById = async (
  req: Request,
  res: Response
) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID.",
      });
    }

    const id = Number(req.params.id);

    const result = await getInvoiceById(id);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found.",
      });
    }

    return res.json({
      success: true,
      invoice: result.rows[0],
    });
  } catch (error) {
    console.error("Get invoice error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch invoice.",
    });
  }
};

/* =========================================================
   CREATE INVOICE
   ========================================================= */

export const create = async (
  req: Request,
  res: Response
) => {
  try {
    const {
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
    } = req.body;

    if (!isValidNumber(customer_id)) {
      return res.status(400).json({
        success: false,
        message: "Valid customer ID is required.",
      });
    }

    const customerId = Number(customer_id);

    if (
      !Number.isInteger(customerId) ||
      customerId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid customer ID is required.",
      });
    }

    if (!isValidDate(invoice_date)) {
      return res.status(400).json({
        success: false,
        message: "Valid invoice date is required.",
      });
    }

    const normalizedDueDate =
      normalizeNullableString(due_date);

    if (
      normalizedDueDate !== null &&
      !isValidDate(normalizedDueDate)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid due date.",
      });
    }

    if (
      !isDueDateValid(
        invoice_date,
        normalizedDueDate
      )
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Due date cannot be earlier than invoice date.",
      });
    }

    if (!isValidStatus(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice status.",
      });
    }

    if (!isNonNegativeNumber(subtotal)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subtotal.",
      });
    }

    if (!isNonNegativeNumber(discount_amount)) {
      return res.status(400).json({
        success: false,
        message: "Invalid discount amount.",
      });
    }

    if (!isNonNegativeNumber(tax_amount)) {
      return res.status(400).json({
        success: false,
        message: "Invalid tax amount.",
      });
    }

    if (!isNonNegativeNumber(total_amount)) {
      return res.status(400).json({
        success: false,
        message: "Invalid total amount.",
      });
    }

    if (!isNonNegativeNumber(paid_amount)) {
      return res.status(400).json({
        success: false,
        message: "Invalid paid amount.",
      });
    }

    if (!isNonNegativeNumber(outstanding_amount)) {
      return res.status(400).json({
        success: false,
        message: "Invalid outstanding amount.",
      });
    }

    if (Number(paid_amount) > Number(total_amount)) {
      return res.status(400).json({
        success: false,
        message:
          "Paid amount cannot exceed total amount.",
      });
    }

    if (
      Math.abs(
        Number(outstanding_amount) -
          (Number(total_amount) -
            Number(paid_amount))
      ) > 0.01
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Outstanding amount must equal total amount minus paid amount.",
      });
    }

    const result = await createInvoiceModel({
      customer_id: customerId,
      invoice_date,
      due_date: normalizedDueDate,
      status,
      subtotal: Number(subtotal),
      discount_amount: Number(discount_amount),
      tax_amount: Number(tax_amount),
      total_amount: Number(total_amount),
      paid_amount: Number(paid_amount),
      outstanding_amount: Number(outstanding_amount),
      notes: normalizeNullableString(notes),
    });

    return res.status(201).json({
      success: true,
      message: "Invoice created successfully.",
      invoice: result.rows[0],
    });
  } catch (error: any) {
    console.error("Create invoice error:", error);

    if (error?.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Invoice number already exists.",
      });
    }

    if (error?.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "Customer not found.",
      });
    }

    if (error?.code === "23514") {
      return res.status(400).json({
        success: false,
        message: "Invoice data violates a database constraint.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create invoice.",
    });
  }
};

/* =========================================================
   UPDATE INVOICE
   ========================================================= */

export const update = async (
  req: Request,
  res: Response
) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID.",
      });
    }

    const id = Number(req.params.id);

    const existing = await getInvoiceById(id);

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found.",
      });
    }

    const {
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
    } = req.body;

    if (
      typeof invoice_number !== "string" ||
      invoice_number.trim() === ""
    ) {
      return res.status(400).json({
        success: false,
        message: "Invoice number is required.",
      });
    }

    if (!isValidNumber(customer_id)) {
      return res.status(400).json({
        success: false,
        message: "Valid customer ID is required.",
      });
    }

    const customerId = Number(customer_id);

    if (
      !Number.isInteger(customerId) ||
      customerId <= 0
    ) {
      return res.status(400).json({
        success: false,
        message: "Valid customer ID is required.",
      });
    }

    if (!isValidDate(invoice_date)) {
      return res.status(400).json({
        success: false,
        message: "Valid invoice date is required.",
      });
    }

    const normalizedDueDate =
      normalizeNullableString(due_date);

    if (
      normalizedDueDate !== null &&
      !isValidDate(normalizedDueDate)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid due date.",
      });
    }

    if (
      !isDueDateValid(
        invoice_date,
        normalizedDueDate
      )
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Due date cannot be earlier than invoice date.",
      });
    }

    if (!isValidStatus(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice status.",
      });
    }

    if (!isNonNegativeNumber(subtotal)) {
      return res.status(400).json({
        success: false,
        message: "Invalid subtotal.",
      });
    }

    if (!isNonNegativeNumber(discount_amount)) {
      return res.status(400).json({
        success: false,
        message: "Invalid discount amount.",
      });
    }

    if (!isNonNegativeNumber(tax_amount)) {
      return res.status(400).json({
        success: false,
        message: "Invalid tax amount.",
      });
    }

    if (!isNonNegativeNumber(total_amount)) {
      return res.status(400).json({
        success: false,
        message: "Invalid total amount.",
      });
    }

    if (!isNonNegativeNumber(paid_amount)) {
      return res.status(400).json({
        success: false,
        message: "Invalid paid amount.",
      });
    }

    if (!isNonNegativeNumber(outstanding_amount)) {
      return res.status(400).json({
        success: false,
        message: "Invalid outstanding amount.",
      });
    }

    if (Number(paid_amount) > Number(total_amount)) {
      return res.status(400).json({
        success: false,
        message:
          "Paid amount cannot exceed total amount.",
      });
    }

    if (
      Math.abs(
        Number(outstanding_amount) -
          (Number(total_amount) -
            Number(paid_amount))
      ) > 0.01
    ) {
      return res.status(400).json({
        success: false,
        message:
          "Outstanding amount must equal total amount minus paid amount.",
      });
    }

    const result = await updateInvoiceModel(id, {
      invoice_number: invoice_number.trim(),
      customer_id: customerId,
      invoice_date,
      due_date: normalizedDueDate,
      status,
      subtotal: Number(subtotal),
      discount_amount: Number(discount_amount),
      tax_amount: Number(tax_amount),
      total_amount: Number(total_amount),
      paid_amount: Number(paid_amount),
      outstanding_amount: Number(outstanding_amount),
      notes: normalizeNullableString(notes),
    });

    return res.json({
      success: true,
      message: "Invoice updated successfully.",
      invoice: result.rows[0],
    });
  } catch (error: any) {
    console.error("Update invoice error:", error);

    if (error?.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Invoice number already exists.",
      });
    }

    if (error?.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "Customer not found.",
      });
    }

    if (error?.code === "23514") {
      return res.status(400).json({
        success: false,
        message: "Invoice data violates a database constraint.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to update invoice.",
    });
  }
};

/* =========================================================
   DELETE INVOICE
   ========================================================= */

export const remove = async (
  req: Request,
  res: Response
) => {
  try {
    if (!isValidId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid invoice ID.",
      });
    }

    const id = Number(req.params.id);

    const result = await deleteInvoiceModel(id);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Invoice not found.",
      });
    }

    return res.json({
      success: true,
      message: "Invoice deleted successfully.",
    });
  } catch (error) {
    console.error("Delete invoice error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete invoice.",
    });
  }
};
