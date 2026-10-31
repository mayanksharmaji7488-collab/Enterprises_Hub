import { useEffect, useState, type FormEvent } from "react";
import { Download, X } from "lucide-react";
import { downloadInvoicePdf } from "../../../utils/invoicePdf";

export type InvoiceStatus =
  | "Draft"
  | "Sent"
  | "Partially Paid"
  | "Paid"
  | "Overdue"
  | "Cancelled";

export interface CustomerOption {
  id: number;
  customer_code: string;
  name: string;
  status: "Active" | "Inactive";
  email?: string | null;
  phone?: string | null;
  billing_address?: string | null;
  tax_number?: string | null;
}

export interface Invoice {
  id: number;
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
  created_at: string;
  updated_at: string;
}

interface InvoiceFormData {
  invoice_number: string;
  customer_id: string;
  invoice_date: string;
  due_date: string;
  status: InvoiceStatus;
  subtotal: string;
  discount_amount: string;
  tax_amount: string;
  paid_amount: string;
  notes: string;
}

interface InvoiceFormModalProps {
  open: boolean;
  invoice: Invoice | null;
  nextInvoiceNumber: string;
  customers: CustomerOption[];
  submitting: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (data: {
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
  }) => void;
}

const emptyForm: InvoiceFormData = {
  invoice_number: "",
  customer_id: "",
  invoice_date: new Date().toISOString().slice(0, 10),
  due_date: "",
  status: "Draft",
  subtotal: "",
  discount_amount: "0",
  tax_amount: "0",
  paid_amount: "0",
  notes: "",
};

const inputClass =
  "w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500";

const labelClass =
  "mb-2 block text-sm font-medium text-slate-300";

const statusOptions: InvoiceStatus[] = [
  "Draft",
  "Sent",
  "Partially Paid",
  "Paid",
  "Overdue",
  "Cancelled",
];

const toNumber = (value: string) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : 0;
};

const formatAmount = (value: number) => {
  return value.toFixed(2);
};

const getDateValue = (value: string | null | undefined) => {
  if (!value) {
    return "";
  }

  return value.slice(0, 10);
};

export default function InvoiceFormModal({
  open,
  invoice,
  nextInvoiceNumber,
  customers,
  submitting,
  error,
  onClose,
  onSubmit,
}: InvoiceFormModalProps) {
  const [form, setForm] = useState<InvoiceFormData>(emptyForm);
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    if (!open) {
      return;
    }

    if (invoice) {
      setForm({
        invoice_number: invoice.invoice_number,
        customer_id: String(invoice.customer_id),
        invoice_date: getDateValue(invoice.invoice_date),
        due_date: getDateValue(invoice.due_date),
        status: invoice.status,
        subtotal: String(invoice.subtotal),
        discount_amount: String(invoice.discount_amount),
        tax_amount: String(invoice.tax_amount),
        paid_amount: String(invoice.paid_amount),
        notes: invoice.notes ?? "",
      });
    } else {
      setForm({ ...emptyForm, invoice_number: nextInvoiceNumber });
    }

    setValidationError("");
  }, [open, invoice, nextInvoiceNumber]);

  if (!open) {
    return null;
  }

  const subtotal = toNumber(form.subtotal);
  const discountAmount = toNumber(form.discount_amount);
  const taxAmount = toNumber(form.tax_amount);
  const paidAmount = toNumber(form.paid_amount);

  const totalAmount =
    subtotal - discountAmount + taxAmount;

  const outstandingAmount =
    totalAmount - paidAmount;
  const selectedCustomer = customers.find(
    (customer) => customer.id === Number(form.customer_id),
  );

  const handleDownload = () => {
    downloadInvoicePdf({
      invoice: {
        invoice_number: form.invoice_number,
        invoice_date: form.invoice_date,
        due_date: form.due_date || null,
        status: form.status,
        subtotal,
        discount_amount: discountAmount,
        tax_amount: taxAmount,
        total_amount: totalAmount,
        paid_amount: paidAmount,
        outstanding_amount: outstandingAmount,
        notes: form.notes.trim() || null,
      },
      customer: selectedCustomer,
    });
  };

  const updateField = (
    field: keyof InvoiceFormData,
    value: string
  ) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setValidationError("");
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();

    if (!form.customer_id) {
      setValidationError("Please select a customer.");
      return;
    }

    if (!form.invoice_date) {
      setValidationError("Invoice date is required.");
      return;
    }

    if (form.due_date && form.due_date < form.invoice_date) {
      setValidationError(
        "Due date cannot be earlier than invoice date."
      );
      return;
    }

    if (subtotal < 0) {
      setValidationError(
        "Subtotal cannot be negative."
      );
      return;
    }

    if (discountAmount < 0) {
      setValidationError(
        "Discount amount cannot be negative."
      );
      return;
    }

    if (taxAmount < 0) {
      setValidationError(
        "Tax amount cannot be negative."
      );
      return;
    }

    if (discountAmount > subtotal) {
      setValidationError(
        "Discount cannot exceed subtotal."
      );
      return;
    }

    if (totalAmount < 0) {
      setValidationError(
        "Total amount cannot be negative."
      );
      return;
    }

    if (paidAmount < 0) {
      setValidationError(
        "Paid amount cannot be negative."
      );
      return;
    }

    if (paidAmount > totalAmount) {
      setValidationError(
        "Paid amount cannot exceed total amount."
      );
      return;
    }

    onSubmit({
      invoice_number: form.invoice_number,
      customer_id: Number(form.customer_id),
      invoice_date: form.invoice_date,
      due_date: form.due_date || null,
      status: form.status,
      subtotal,
      discount_amount: discountAmount,
      tax_amount: taxAmount,
      total_amount: Number(
        formatAmount(totalAmount)
      ),
      paid_amount: paidAmount,
      outstanding_amount: Number(
        formatAmount(outstandingAmount)
      ),
      notes: form.notes.trim() || null,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 border-b border-slate-800 px-6 py-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-blue-400">
              Invoice
            </p>

            <h2 className="mt-1 text-xl font-semibold text-white">
              {invoice
                ? "Edit Invoice"
                : "Create Invoice"}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {invoice
                ? "Update invoice details."
                : "Create a new invoice."}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={handleDownload} disabled={submitting} className="inline-flex items-center gap-2 rounded-lg border border-amber-400/40 px-3 py-2 text-sm font-medium text-amber-300 transition hover:bg-amber-400/10 disabled:cursor-not-allowed disabled:opacity-50">
              <Download size={16} /> Download PDF
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              <X size={22} />
            </button>
          </div>
        </div>

        {/* Body */}
        <form
          onSubmit={handleSubmit}
          className="overflow-y-auto"
        >
          <div className="space-y-6 p-6">
            {(validationError || error) && (
              <div className="rounded-xl border border-red-900/60 bg-red-950/30 px-4 py-3 text-sm text-red-300">
                {validationError || error}
              </div>
            )}

            {/* Basic Information */}
            <div>
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
                Basic Information
              </h3>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label className={labelClass}>
                    Invoice Number *
                  </label>

                  <input
                    type="text"
                    value={form.invoice_number}
                    placeholder="INV-001"
                    className={inputClass}
                    disabled={submitting || !invoice}
                  />
                  {!invoice && <p className="mt-2 text-xs text-slate-500">Assigned automatically when the invoice is saved.</p>}
                </div>

                <div>
                  <label className={labelClass}>
                    Customer *
                  </label>

                  <select
                    value={form.customer_id}
                    onChange={(event) =>
                      updateField(
                        "customer_id",
                        event.target.value
                      )
                    }
                    className={inputClass}
                    disabled={submitting}
                  >
                    <option value="">
                      Select customer
                    </option>

                    {customers.map((customer) => (
                      <option
                        key={customer.id}
                        value={customer.id}
                      >
                        {customer.customer_code} —{" "}
                        {customer.name}
                        {customer.status ===
                          "Inactive"
                          ? " (Inactive)"
                          : ""}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={labelClass}>
                    Invoice Date *
                  </label>

                  <input
                    type="date"
                    value={form.invoice_date}
                    onChange={(event) =>
                      updateField(
                        "invoice_date",
                        event.target.value
                      )
                    }
                    className={inputClass}
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Due Date
                  </label>

                  <input
                    type="date"
                    value={form.due_date}
                    min={form.invoice_date}
                    onChange={(event) =>
                      updateField(
                        "due_date",
                        event.target.value
                      )
                    }
                    className={inputClass}
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Status *
                  </label>

                  <select
                    value={form.status}
                    onChange={(event) =>
                      updateField(
                        "status",
                        event.target.value as InvoiceStatus
                      )
                    }
                    className={inputClass}
                    disabled={submitting}
                  >
                    {statusOptions.map((status) => (
                      <option
                        key={status}
                        value={status}
                      >
                        {status}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Amounts */}
            <div>
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
                Invoice Amounts
              </h3>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <div>
                  <label className={labelClass}>
                    Subtotal *
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.subtotal}
                    onChange={(event) =>
                      updateField(
                        "subtotal",
                        event.target.value
                      )
                    }
                    placeholder="0.00"
                    className={inputClass}
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Discount Amount
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.discount_amount}
                    onChange={(event) =>
                      updateField(
                        "discount_amount",
                        event.target.value
                      )
                    }
                    placeholder="0.00"
                    className={inputClass}
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Tax Amount
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.tax_amount}
                    onChange={(event) =>
                      updateField(
                        "tax_amount",
                        event.target.value
                      )
                    }
                    placeholder="0.00"
                    className={inputClass}
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Paid Amount
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.paid_amount}
                    onChange={(event) =>
                      updateField(
                        "paid_amount",
                        event.target.value
                      )
                    }
                    placeholder="0.00"
                    className={inputClass}
                    disabled={submitting}
                  />
                </div>
              </div>

              {/* Calculated totals */}
              <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                  <p className="text-xs uppercase tracking-wider text-slate-500">
                    Total Amount
                  </p>

                  <p className="mt-1 text-xl font-semibold text-white">
                    {formatAmount(totalAmount)}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Subtotal − Discount + Tax
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                  <p className="text-xs uppercase tracking-wider text-slate-500">
                    Outstanding Amount
                  </p>

                  <p className="mt-1 text-xl font-semibold text-white">
                    {formatAmount(outstandingAmount)}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Total − Paid
                  </p>
                </div>
              </div>
            </div>

            {/* Notes */}
            <div>
              <label className={labelClass}>
                Notes
              </label>

              <textarea
                value={form.notes}
                onChange={(event) =>
                  updateField(
                    "notes",
                    event.target.value
                  )
                }
                placeholder="Optional invoice notes..."
                rows={4}
                className={`${inputClass} resize-none`}
                disabled={submitting}
              />
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-800 bg-slate-950 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? "Saving..."
                : invoice
                  ? "Update Invoice"
                  : "Create Invoice"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
