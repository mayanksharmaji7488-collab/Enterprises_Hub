import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";

import type { Invoice } from "./InvoiceFormModal";

export type PaymentMethod =
  | "Cash"
  | "Bank Transfer"
  | "UPI"
  | "Card"
  | "Cheque"
  | "Other";

export interface Payment {
  id: number;
  invoice_id: number;
  payment_date: string;
  amount: number;
  payment_method: PaymentMethod;
  reference_number: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface PaymentFormData {
  invoice_id: number;
  payment_date: string;
  amount: number;
  payment_method: PaymentMethod;
  reference_number: string | null;
  notes: string | null;
}

interface PaymentFormValues {
  payment_date: string;
  amount: string;
  payment_method: PaymentMethod;
  reference_number: string;
  notes: string;
}

interface PaymentFormModalProps {
  open: boolean;
  invoice: Invoice | null;
  payment: Payment | null;
  submitting: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (data: PaymentFormData) => void;
}

const paymentMethods: PaymentMethod[] = [
  "Cash",
  "Bank Transfer",
  "UPI",
  "Card",
  "Cheque",
  "Other",
];

const inputClass =
  "w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500";

const labelClass =
  "mb-2 block text-sm font-medium text-slate-300";

const getToday = () => new Date().toISOString().slice(0, 10);

const emptyForm = (): PaymentFormValues => ({
  payment_date: getToday(),
  amount: "",
  payment_method: "UPI",
  reference_number: "",
  notes: "",
});

export default function PaymentFormModal({
  open,
  invoice,
  payment,
  submitting,
  error,
  onClose,
  onSubmit,
}: PaymentFormModalProps) {
  const [form, setForm] = useState<PaymentFormValues>(
    emptyForm
  );
  const [validationError, setValidationError] = useState("");

  useEffect(() => {
    if (!open) {
      return;
    }

    if (payment) {
      setForm({
        payment_date: payment.payment_date.slice(0, 10),
        amount: String(payment.amount),
        payment_method: payment.payment_method,
        reference_number: payment.reference_number ?? "",
        notes: payment.notes ?? "",
      });
    } else {
      setForm({
        ...emptyForm(),
        amount: invoice
          ? String(Number(invoice.outstanding_amount))
          : "",
      });
    }

    setValidationError("");
  }, [open, payment, invoice]);

  if (!open || !invoice) {
    return null;
  }

  const isEditing = Boolean(payment);
  const maximumAmount =
    Number(invoice.outstanding_amount) +
    Number(payment?.amount ?? 0);

  const updateField = (
    field: keyof PaymentFormValues,
    value: string
  ) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
    setValidationError("");
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const amount = Number(form.amount);

    if (!form.payment_date) {
      setValidationError("Payment date is required.");
      return;
    }

    if (!Number.isFinite(amount) || amount <= 0) {
      setValidationError("Payment amount must be greater than zero.");
      return;
    }

    if (amount > maximumAmount) {
      setValidationError(
        "Payment amount cannot exceed the remaining invoice balance."
      );
      return;
    }

    onSubmit({
      invoice_id: invoice.id,
      payment_date: form.payment_date,
      amount,
      payment_method: form.payment_method,
      reference_number: form.reference_number.trim() || null,
      notes: form.notes.trim() || null,
    });
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl">
        <div className="flex items-start justify-between border-b border-slate-800 px-6 py-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-blue-400">
              {isEditing ? "Edit Payment" : "Record Payment"}
            </p>

            <h2 className="mt-1 text-xl font-semibold text-white">
              {invoice.invoice_number}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              Remaining balance: ₹
              {Number(invoice.outstanding_amount).toLocaleString("en-IN", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Close payment form"
          >
            <X size={22} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="space-y-5 px-6 py-6">
            {(error || validationError) && (
              <div className="rounded-xl border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-400">
                {validationError || error}
              </div>
            )}

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <label>
                <span className={labelClass}>Payment Date</span>
                <input
                  type="date"
                  value={form.payment_date}
                  onChange={(event) =>
                    updateField("payment_date", event.target.value)
                  }
                  className={inputClass}
                  required
                />
              </label>

              <label>
                <span className={labelClass}>Amount</span>
                <input
                  type="number"
                  min="0.01"
                  max={maximumAmount}
                  step="0.01"
                  value={form.amount}
                  onChange={(event) =>
                    updateField("amount", event.target.value)
                  }
                  className={inputClass}
                  placeholder="0.00"
                  required
                />
              </label>
            </div>

            <label>
              <span className={labelClass}>Payment Method</span>
              <select
                value={form.payment_method}
                onChange={(event) =>
                  updateField("payment_method", event.target.value)
                }
                className={inputClass}
              >
                {paymentMethods.map((method) => (
                  <option key={method} value={method}>
                    {method}
                  </option>
                ))}
              </select>
            </label>

            <label>
              <span className={labelClass}>
                Reference Number <span className="text-slate-500">(optional)</span>
              </span>
              <input
                type="text"
                value={form.reference_number}
                onChange={(event) =>
                  updateField("reference_number", event.target.value)
                }
                className={inputClass}
                placeholder="Transaction or receipt number"
              />
            </label>

            <label>
              <span className={labelClass}>
                Notes <span className="text-slate-500">(optional)</span>
              </span>
              <textarea
                value={form.notes}
                onChange={(event) =>
                  updateField("notes", event.target.value)
                }
                rows={3}
                className={inputClass}
                placeholder="Optional payment notes..."
              />
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-800 px-6 py-4">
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
                : isEditing
                  ? "Save Payment"
                  : "Record Payment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
