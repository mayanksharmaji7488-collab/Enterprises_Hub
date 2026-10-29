import { X } from "lucide-react";

import type {
  Customer,
} from "./CustomerFormModal";

interface CustomerViewModalProps {
  open: boolean;
  customer?: Customer | null;
  onClose: () => void;
}

export default function CustomerViewModal({
  open,
  customer,
  onClose,
}: CustomerViewModalProps) {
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
          max-w-2xl
          max-h-[90vh]
          overflow-y-auto
          rounded-2xl
          border
          border-slate-800
          bg-slate-950
          shadow-2xl
        "
      >
        {/* Header */}
        <div
          className="
            flex items-center justify-between
            border-b border-slate-800
            px-7 py-5
          "
        >
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-blue-400">
              Customer
            </p>

            <h2 className="mt-1 text-xl font-semibold text-white">
              {customer.name}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {customer.customer_code}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="
              rounded-xl
              p-2
              text-slate-500
              transition
              hover:bg-slate-800
              hover:text-white
            "
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        {/* Details */}
        <div className="space-y-6 p-7">
          <div className="grid gap-5 sm:grid-cols-2">
            <Detail
              label="Customer Code"
              value={customer.customer_code}
            />

            <Detail
              label="Name"
              value={customer.name}
            />

            <Detail
              label="Email"
              value={customer.email || "—"}
            />

            <Detail
              label="Phone"
              value={customer.phone || "—"}
            />

            <Detail
              label="Tax Number"
              value={customer.tax_number || "—"}
            />

            <div>
              <p className="text-xs uppercase tracking-wide text-slate-500">
                Status
              </p>

              <span
                className={`
                  mt-2
                  inline-flex
                  items-center
                  rounded-full
                  px-3
                  py-1
                  text-xs
                  font-medium
                  ${
                    customer.status === "Active"
                      ? "bg-emerald-500/10 text-emerald-400"
                      : "bg-slate-700/60 text-slate-400"
                  }
                `}
              >
                <span
                  className={`
                    mr-2
                    h-1.5
                    w-1.5
                    rounded-full
                    ${
                      customer.status === "Active"
                        ? "bg-emerald-400"
                        : "bg-slate-500"
                    }
                  `}
                />

                {customer.status}
              </span>
            </div>
          </div>

          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Billing Address
            </p>

            <div
              className="
                mt-2
                min-h-20
                rounded-xl
                border border-slate-800
                bg-slate-900
                p-4
                text-sm
                leading-6
                text-slate-300
              "
            >
              {customer.billing_address || (
                <span className="text-slate-600">
                  No billing address provided.
                </span>
              )}
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <Detail
              label="Created"
              value={formatDate(customer.created_at)}
            />

            <Detail
              label="Last Updated"
              value={formatDate(customer.updated_at)}
            />
          </div>
        </div>

        {/* Footer */}
        <div
          className="
            flex justify-end
            border-t border-slate-800
            px-7 py-5
          "
        >
          <button
            type="button"
            onClick={onClose}
            className="
              rounded-xl
              border border-slate-700
              px-5 py-2.5
              text-sm font-medium
              text-slate-300
              transition
              hover:bg-slate-800
              hover:text-white
            "
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

interface DetailProps {
  label: string;
  value: string;
}

function Detail({
  label,
  value,
}: DetailProps) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-slate-500">
        {label}
      </p>

      <p className="mt-2 text-sm font-medium text-slate-200">
        {value}
      </p>
    </div>
  );
}

function formatDate(value: string) {
  if (!value) {
    return "—";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}