import { ClientSession } from "mongoose";
import { isValidObjectId, toObjectId } from "../db";
import { InvoiceItemModel, serializeDoc, serializeId } from "../schemas";

export interface InvoiceItemInput {
  invoice_id: string;
  product_service_id: string | null;
  item_name: string;
  description: string | null;
  quantity: number;
  unit_price: number;
  discount_amount: number;
  tax_rate: number;
  tax_amount: number;
  line_total: number;
}

const serializeInvoiceItem = (doc: Record<string, any>) => {
  const serialized = serializeDoc(doc)!;
  return {
    ...serialized,
    invoice_id: serializeId(serialized.invoice_id)!,
    product_service_id: serializeId(serialized.product_service_id),
  };
};

export const listInvoiceItems = async () => {
  const docs = await InvoiceItemModel.find()
    .sort({ created_at: 1, _id: 1 })
    .lean();

  return {
    rows: docs.map(serializeInvoiceItem),
  };
};

export const getInvoiceItemById = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const doc = await InvoiceItemModel.findById(id).lean();
  return {
    rows: doc ? [serializeInvoiceItem(doc)] : [],
  };
};

export const getInvoiceItemsByInvoiceId = async (invoiceId: string) => {
  if (!isValidObjectId(invoiceId)) {
    return { rows: [] };
  }

  const docs = await InvoiceItemModel.find({ invoice_id: invoiceId })
    .sort({ created_at: 1, _id: 1 })
    .lean();

  return {
    rows: docs.map(serializeInvoiceItem),
  };
};

export const createInvoiceItem = async (
  item: InvoiceItemInput,
  session?: ClientSession
) => {
  const [created] = await InvoiceItemModel.create(
    [
      {
        invoice_id: toObjectId(item.invoice_id),
        product_service_id: item.product_service_id
          ? toObjectId(item.product_service_id)
          : null,
        item_name: item.item_name,
        description: item.description,
        quantity: item.quantity,
        unit_price: item.unit_price,
        discount_amount: item.discount_amount,
        tax_rate: item.tax_rate,
        tax_amount: item.tax_amount,
        line_total: item.line_total,
      },
    ],
    { session }
  );

  return {
    rows: [serializeInvoiceItem(created.toJSON())],
  };
};

export const updateInvoiceItem = async (
  id: string,
  item: InvoiceItemInput,
  session?: ClientSession
) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const updated = await InvoiceItemModel.findByIdAndUpdate(
    id,
    {
      invoice_id: toObjectId(item.invoice_id),
      product_service_id: item.product_service_id
        ? toObjectId(item.product_service_id)
        : null,
      item_name: item.item_name,
      description: item.description,
      quantity: item.quantity,
      unit_price: item.unit_price,
      discount_amount: item.discount_amount,
      tax_rate: item.tax_rate,
      tax_amount: item.tax_amount,
      line_total: item.line_total,
    },
    { new: true, runValidators: true, session }
  ).lean();

  return {
    rows: updated ? [serializeInvoiceItem(updated)] : [],
  };
};

export const deleteInvoiceItem = async (
  id: string,
  session?: ClientSession
) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const deleted = await InvoiceItemModel.findByIdAndDelete(id, { session })
    .select("_id")
    .lean();

  return {
    rows: deleted ? [{ id: String(deleted._id) }] : [],
  };
};
