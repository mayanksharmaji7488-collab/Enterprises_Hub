import { AlertTriangle, X } from "lucide-react";
import type { Invoice } from "./InvoiceFormModal";

interface DeleteInvoiceModalProps {
  open: boolean;
  invoice: Invoice | null;
  deleting: boolean;
  error: string;
  onClose: () => void;
  onConfirm: () => void;
}

export default function DeleteInvoiceModal({
  open,
  invoice,
  deleting,
  error,
  onClose,
  onConfirm,
}: DeleteInvoiceModalProps) {
  if (!open || !invoice) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/10 text-red-400">
              <AlertTriangle size={20} />
            </div>

            <div>
              <h2 className="text-lg font-semibold text-white">
                Delete Invoice
              </h2>

              <p className="text-sm text-slate-500">
                This action cannot be undone.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X size={20} />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-6">
          <p className="text-sm leading-6 text-slate-300">
            Are you sure you want to delete invoice{" "}
            <span className="font-semibold text-white">
              {invoice.invoice_number}
            </span>
            ?
          </p>

          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <p className="text-xs uppercase tracking-wider text-slate-500">
              Invoice
            </p>

            <p className="mt-1 text-sm font-medium text-white">
              {invoice.invoice_number}
            </p>

            <p className="mt-1 text-xs text-slate-500">
              Total: ₹
              {Number(
                invoice.total_amount
              ).toFixed(2)}
            </p>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-red-900/60 bg-red-950/30 px-4 py-3 text-sm text-red-300">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-slate-800 px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="rounded-xl bg-red-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-red-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {deleting
              ? "Deleting..."
              : "Delete Invoice"}
          </button>
        </div>
      </div>
    </div>
  );
}