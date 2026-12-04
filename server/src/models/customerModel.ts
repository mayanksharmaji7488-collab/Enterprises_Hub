import { isValidObjectId } from "../db";
import {
  CounterModel,
  CustomerModel,
  InvoiceModel,
  serializeDoc,
} from "../schemas";

export type CustomerStatus = "Active" | "Inactive";

export interface CustomerInput {
  customer_code: string;
  name: string;
  email: string | null;
  phone: string | null;
  billing_address: string | null;
  tax_number: string | null;
  status: CustomerStatus;
}

export type CustomerCreateInput = Omit<CustomerInput, "customer_code">;

export const listCustomers = async () => {
  const docs = await CustomerModel.find()
    .sort({ created_at: -1, _id: -1 })
    .lean();

  return {
    rows: docs.map((doc) => serializeDoc(doc)!),
  };
};

export const getCustomerById = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const doc = await CustomerModel.findById(id).lean();
  return {
    rows: doc ? [serializeDoc(doc)!] : [],
  };
};

export const createCustomer = async (customer: CustomerCreateInput) => {
  const counter = await CounterModel.findOneAndUpdate(
    { _id: "customer_code" },
    { $inc: { seq: 1 } },
    { upsert: true, new: true }
  );

  const customerCode = `CUST-${String(counter.seq).padStart(3, "0")}`;

  const created = await CustomerModel.create({
    customer_code: customerCode,
    name: customer.name,
    email: customer.email,
    phone: customer.phone,
    billing_address: customer.billing_address,
    tax_number: customer.tax_number,
    status: customer.status,
  });

  return {
    rows: [serializeDoc(created)!],
  };
};

export const updateCustomer = async (id: string, customer: CustomerInput) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const updated = await CustomerModel.findByIdAndUpdate(
    id,
    {
      customer_code: customer.customer_code,
      name: customer.name,
      email: customer.email,
      phone: customer.phone,
      billing_address: customer.billing_address,
      tax_number: customer.tax_number,
      status: customer.status,
    },
    { new: true, runValidators: true }
  ).lean();

  return {
    rows: updated ? [serializeDoc(updated)!] : [],
  };
};

export const deleteCustomer = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const hasInvoices = await InvoiceModel.exists({ customer_id: id });
  if (hasInvoices) {
    const error = new Error(
      "Cannot delete customer with existing invoices."
    ) as Error & { code: string };
    error.code = "FOREIGN_KEY_VIOLATION";
    throw error;
  }

  const deleted = await CustomerModel.findByIdAndDelete(id)
    .select("_id")
    .lean();

  return {
    rows: deleted ? [{ id: String(deleted._id) }] : [],
  };
};
