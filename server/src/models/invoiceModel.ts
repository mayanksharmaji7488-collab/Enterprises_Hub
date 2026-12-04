import { ClientSession } from "mongoose";
import { isValidObjectId, runInTransaction, toObjectId } from "../db";
import {
  CounterModel,
  CustomerModel,
  InvoiceItemModel,
  InvoiceModel,
  PaymentModel,
  serializeDoc,
  serializeId,
} from "../schemas";

export type InvoiceStatus =
  | "Draft"
  | "Sent"
  | "Partially Paid"
  | "Paid"
  | "Overdue"
  | "Cancelled";

export interface InvoiceInput {
  invoice_number: string;
  customer_id: string;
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

const serializeInvoice = (doc: Record<string, any>) => {
  const serialized = serializeDoc(doc)!;
  return {
    ...serialized,
    customer_id: serializeId(serialized.customer_id)!,
  };
};

export const listInvoices = async () => {
  const docs = await InvoiceModel.find()
    .sort({ created_at: -1, _id: -1 })
    .lean();

  return {
    rows: docs.map(serializeInvoice),
  };
};

export const getInvoiceById = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const doc = await InvoiceModel.findById(id).lean();
  return {
    rows: doc ? [serializeInvoice(doc)] : [],
  };
};

export const createInvoice = async (
  invoice: Omit<InvoiceInput, "invoice_number">
) => {
  if (!isValidObjectId(invoice.customer_id)) {
    const error = new Error("Customer not found.") as Error & { code: string };
    error.code = "FOREIGN_KEY_VIOLATION";
    throw error;
  }

  const customerExists = await CustomerModel.exists({ _id: invoice.customer_id });
  if (!customerExists) {
    const error = new Error("Customer not found.") as Error & { code: string };
    error.code = "FOREIGN_KEY_VIOLATION";
    throw error;
  }

  const counter = await CounterModel.findOneAndUpdate(
    { _id: "invoice_number" },
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );

  const invoiceNumber = `INV-${String(counter.seq).padStart(3, "0")}`;

  const created = await InvoiceModel.create({
    invoice_number: invoiceNumber,
    customer_id: toObjectId(invoice.customer_id),
    invoice_date: invoice.invoice_date,
    due_date: invoice.due_date,
    status: invoice.status,
    subtotal: invoice.subtotal,
    discount_amount: invoice.discount_amount,
    tax_amount: invoice.tax_amount,
    total_amount: invoice.total_amount,
    paid_amount: invoice.paid_amount,
    outstanding_amount: invoice.outstanding_amount,
    notes: invoice.notes,
  });

  return {
    rows: [serializeInvoice(created.toJSON())],
  };
};

export const updateInvoice = async (id: string, invoice: InvoiceInput) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  if (!isValidObjectId(invoice.customer_id)) {
    const error = new Error("Customer not found.") as Error & { code: string };
    error.code = "FOREIGN_KEY_VIOLATION";
    throw error;
  }

  const customerExists = await CustomerModel.exists({ _id: invoice.customer_id });
  if (!customerExists) {
    const error = new Error("Customer not found.") as Error & { code: string };
    error.code = "FOREIGN_KEY_VIOLATION";
    throw error;
  }

  const updated = await InvoiceModel.findByIdAndUpdate(
    id,
    {
      invoice_number: invoice.invoice_number,
      customer_id: toObjectId(invoice.customer_id),
      invoice_date: invoice.invoice_date,
      due_date: invoice.due_date,
      status: invoice.status,
      subtotal: invoice.subtotal,
      discount_amount: invoice.discount_amount,
      tax_amount: invoice.tax_amount,
      total_amount: invoice.total_amount,
      paid_amount: invoice.paid_amount,
      outstanding_amount: invoice.outstanding_amount,
      notes: invoice.notes,
    },
    { new: true, runValidators: true }
  ).lean();

  return {
    rows: updated ? [serializeInvoice(updated)] : [],
  };
};

export const deleteInvoice = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  return runInTransaction(async (session) => {
    const deleted = await InvoiceModel.findByIdAndDelete(id, { session })
      .select("_id")
      .lean();

    if (!deleted) {
      return { rows: [] };
    }

    await InvoiceItemModel.deleteMany({ invoice_id: id }, { session });
    await PaymentModel.deleteMany({ invoice_id: id }, { session });

    return {
      rows: [{ id: String(deleted._id) }],
    };
  });
};

export const recalculateInvoiceTotals = async (
  invoiceId: string,
  session?: ClientSession
) => {
  if (!isValidObjectId(invoiceId)) {
    return { rows: [] };
  }

  const objectId = toObjectId(invoiceId);
  const agg = await InvoiceItemModel.aggregate([
    { $match: { invoice_id: objectId } },
    {
      $group: {
        _id: null,
        subtotal: { $sum: { $multiply: ["$quantity", "$unit_price"] } },
        discount_amount: { $sum: "$discount_amount" },
        tax_amount: { $sum: "$tax_amount" },
      },
    },
  ]).session(session ?? null);

  const subtotal = Number((agg[0]?.subtotal ?? 0).toFixed(2));
  const discountAmount = Number((agg[0]?.discount_amount ?? 0).toFixed(2));
  const taxAmount = Number((agg[0]?.tax_amount ?? 0).toFixed(2));
  const totalAmount = Number((subtotal - discountAmount + taxAmount).toFixed(2));

  const existingInvoice = await InvoiceModel.findById(invoiceId)
    .select("paid_amount")
    .session(session ?? null)
    .lean();

  if (!existingInvoice) {
    return { rows: [] };
  }

  const paidAmount = Number(existingInvoice.paid_amount ?? 0);
  const outstandingAmount = Number((totalAmount - paidAmount).toFixed(2));

  const updated = await InvoiceModel.findByIdAndUpdate(
    invoiceId,
    {
      subtotal,
      discount_amount: discountAmount,
      tax_amount: taxAmount,
      total_amount: totalAmount,
      outstanding_amount: outstandingAmount,
    },
    { new: true, session }
  ).lean();

  return {
    rows: updated ? [serializeInvoice(updated)] : [],
  };
};
