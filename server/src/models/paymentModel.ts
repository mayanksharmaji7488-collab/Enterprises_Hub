import { ClientSession } from "mongoose";
import { isValidObjectId, runInTransaction, toObjectId } from "../db";
import {
  InvoiceModel,
  PaymentModel,
  serializeDoc,
  serializeId,
} from "../schemas";

export type PaymentMethod =
  | "Cash"
  | "Bank Transfer"
  | "UPI"
  | "Card"
  | "Cheque"
  | "Other";

export interface PaymentInput {
  invoice_id: string;
  payment_date: string;
  amount: number;
  payment_method: PaymentMethod;
  reference_number: string | null;
  notes: string | null;
}

const serializePayment = (doc: Record<string, any>) => {
  const serialized = serializeDoc(doc)!;
  return {
    ...serialized,
    invoice_id: serializeId(serialized.invoice_id)!,
  };
};

const recalculateInvoicePaymentSummary = async (
  session: ClientSession,
  invoiceId: string
) => {
  const invoice = await InvoiceModel.findById(invoiceId)
    .select("total_amount status")
    .session(session)
    .lean();

  if (!invoice) {
    const error: any = new Error("Invoice not found.");
    error.code = "INVOICE_NOT_FOUND";
    throw error;
  }

  const paymentAgg = await PaymentModel.aggregate([
    { $match: { invoice_id: toObjectId(invoiceId) } },
    { $group: { _id: null, paid_amount: { $sum: "$amount" } } },
  ]).session(session);

  const totalAmount = Number(invoice.total_amount);
  const paidAmount = Number((paymentAgg[0]?.paid_amount ?? 0).toFixed(2));
  const outstandingAmount = Number((totalAmount - paidAmount).toFixed(2));

  let status = invoice.status;

  if (totalAmount > 0 && outstandingAmount === 0) {
    status = "Paid";
  } else if (paidAmount > 0) {
    status = "Partially Paid";
  } else if (status === "Paid" || status === "Partially Paid") {
    status = "Sent";
  }

  await InvoiceModel.findByIdAndUpdate(
    invoiceId,
    {
      paid_amount: paidAmount,
      outstanding_amount: outstandingAmount,
      status,
    },
    { session }
  );
};

export const listPayments = async () => {
  const docs = await PaymentModel.find()
    .sort({ payment_date: -1, _id: -1 })
    .lean();

  return {
    rows: docs.map(serializePayment),
  };
};

export const getPaymentById = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const doc = await PaymentModel.findById(id).lean();
  return {
    rows: doc ? [serializePayment(doc)] : [],
  };
};

export const listPaymentsByInvoice = async (invoiceId: string) => {
  if (!isValidObjectId(invoiceId)) {
    return { rows: [] };
  }

  const docs = await PaymentModel.find({ invoice_id: invoiceId })
    .sort({ payment_date: -1, _id: -1 })
    .lean();

  return {
    rows: docs.map(serializePayment),
  };
};

export const createPayment = async (payment: PaymentInput) => {
  if (!isValidObjectId(payment.invoice_id)) {
    const error: any = new Error("Invoice not found.");
    error.code = "INVOICE_NOT_FOUND";
    throw error;
  }

  return runInTransaction(async (session) => {
    const invoice = await InvoiceModel.findById(payment.invoice_id)
      .select("total_amount paid_amount outstanding_amount status")
      .session(session)
      .lean();

    if (!invoice) {
      const error: any = new Error("Invoice not found.");
      error.code = "INVOICE_NOT_FOUND";
      throw error;
    }

    const outstandingAmount = Number(invoice.outstanding_amount);

    if (payment.amount > outstandingAmount) {
      const error: any = new Error(
        "Payment amount cannot exceed outstanding amount."
      );
      error.code = "PAYMENT_EXCEEDS_OUTSTANDING";
      throw error;
    }

    const [created] = await PaymentModel.create(
      [
        {
          invoice_id: toObjectId(payment.invoice_id),
          payment_date: payment.payment_date,
          amount: payment.amount,
          payment_method: payment.payment_method,
          reference_number: payment.reference_number,
          notes: payment.notes,
        },
      ],
      { session }
    );

    await recalculateInvoicePaymentSummary(session, payment.invoice_id);

    return {
      rows: [serializePayment(created.toJSON())],
    };
  });
};

export const updatePayment = async (id: string, payment: PaymentInput) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  if (!isValidObjectId(payment.invoice_id)) {
    const error: any = new Error("Invoice not found.");
    error.code = "INVOICE_NOT_FOUND";
    throw error;
  }

  return runInTransaction(async (session) => {
    const existingPayment = await PaymentModel.findById(id)
      .session(session)
      .lean();

    if (!existingPayment) {
      return { rows: [] };
    }

    const existingInvoiceId = String(existingPayment.invoice_id);
    const invoiceIds = [...new Set([existingInvoiceId, payment.invoice_id])];

    const targetInvoice = await InvoiceModel.findById(payment.invoice_id)
      .select("total_amount")
      .session(session)
      .lean();

    if (!targetInvoice) {
      const error: any = new Error("Invoice not found.");
      error.code = "INVOICE_NOT_FOUND";
      throw error;
    }

    const otherPaymentsAgg = await PaymentModel.aggregate([
      {
        $match: {
          invoice_id: toObjectId(payment.invoice_id),
          _id: { $ne: toObjectId(id) },
        },
      },
      { $group: { _id: null, paid_amount: { $sum: "$amount" } } },
    ]).session(session);

    const availableAmount =
      Number(targetInvoice.total_amount) -
      Number(otherPaymentsAgg[0]?.paid_amount ?? 0);

    if (payment.amount > availableAmount) {
      const error: any = new Error(
        "Payment amount cannot exceed outstanding amount."
      );
      error.code = "PAYMENT_EXCEEDS_OUTSTANDING";
      throw error;
    }

    const updated = await PaymentModel.findByIdAndUpdate(
      id,
      {
        invoice_id: toObjectId(payment.invoice_id),
        payment_date: payment.payment_date,
        amount: payment.amount,
        payment_method: payment.payment_method,
        reference_number: payment.reference_number,
        notes: payment.notes,
      },
      { new: true, runValidators: true, session }
    ).lean();

    for (const invoiceId of invoiceIds) {
      await recalculateInvoicePaymentSummary(session, invoiceId);
    }

    return {
      rows: updated ? [serializePayment(updated)] : [],
    };
  });
};

export const deletePayment = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  return runInTransaction(async (session) => {
    const existing = await PaymentModel.findById(id)
      .select("_id invoice_id")
      .session(session)
      .lean();

    if (!existing) {
      return { rows: [] };
    }

    const invoiceId = String(existing.invoice_id);

    const deleted = await PaymentModel.findByIdAndDelete(id, { session })
      .select("_id")
      .lean();

    await recalculateInvoicePaymentSummary(session, invoiceId);

    return {
      rows: deleted ? [{ id: String(deleted._id) }] : [],
    };
  });
};
