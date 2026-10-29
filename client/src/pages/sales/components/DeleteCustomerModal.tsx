import {
  AlertTriangle,
  X,
} from "lucide-react";

import type {
  Customer,
} from "./CustomerFormModal";

interface DeleteCustomerModalProps {
  open: boolean;
  customer?: Customer | null;
  deleting?: boolean;
  error?: string;
  onClose: () => void;
  onConfirm: () => void;
}

export default function DeleteCustomerModal({
  open,
  customer,
  deleting = false,
  error = "",
  onClose,
  onConfirm,
}: DeleteCustomerModalProps) {
  if (!open || !customer) {
    return null;
  }

  return (
    <div
      className="
        fixed inset-0 z-50
        flex items-center justify-center
        bg-black/70
        p-4
        backdrop-blur-sm
      "
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        className="
          w-full
          max-w-md
          rounded-2xl
          border
          border-slate-800
          bg-slate-950
          shadow-2xl
        "
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-6">
          <div
            className="
              flex h-11 w-11
              items-center justify-center
              rounded-xl
              bg-red-500/10
              text-red-400
            "
          >
            <AlertTriangle size={21} />
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="
              rounded-xl
              p-2
              text-slate-500
              transition
              hover:bg-slate-800
              hover:text-white
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Content */}
        <div className="px-6 py-5">
          <h2 className="text-lg font-semibold text-white">
            Delete Customer
          </h2>

          <p className="mt-2 text-sm leading-6 text-slate-400">
            Are you sure you want to delete{" "}
            <span className="font-medium text-slate-200">
              {customer.name}
            </span>{" "}
            ({customer.customer_code})?
          </p>

          <p className="mt-2 text-xs text-slate-600">
            This action cannot be undone.
          </p>

          {error && (
            <div
              className="
                mt-5
                rounded-xl
                border border-red-500/20
                bg-red-500/10
                px-4 py-3
                text-sm
                text-red-400
              "
            >
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="
            flex justify-end gap-3
            border-t border-slate-800
            px-6 py-5
          "
        >
          <button
            type="button"
            onClick={onClose}
            disabled={deleting}
            className="
              rounded-xl
              border border-slate-700
              px-5 py-2.5
              text-sm font-medium
              text-slate-300
              transition
              hover:bg-slate-800
              hover:text-white
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={deleting}
            className="
              rounded-xl
              bg-red-600
              px-5 py-2.5
              text-sm font-semibold
              text-white
              transition
              hover:bg-red-700
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >
            {deleting
              ? "Deleting..."
              : "Delete Customer"}
          </button>
        </div>
      </div>
    </div>
  );
}