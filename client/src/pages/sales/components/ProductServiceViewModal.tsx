import { X } from "lucide-react";

import type {
  ProductService,
} from "./ProductServiceFormModal";

interface ProductServiceViewModalProps {
  open: boolean;
  item?: ProductService | null;
  onClose: () => void;
}

export default function ProductServiceViewModal({
  open,
  item,
  onClose,
}: ProductServiceViewModalProps) {
  if (!open || !item) {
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
              {item.item_type}
            </p>

            <h2 className="mt-1 text-xl font-semibold text-white">
              {item.name}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {item.item_code}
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

          <div className="grid gap-4 sm:grid-cols-2">
            <Detail
              label="Item Code"
              value={item.item_code}
            />

            <Detail
              label="Type"
              value={item.item_type}
            />

            <Detail
              label="Unit"
              value={item.unit}
            />

            <Detail
              label="Unit Price"
              value={formatCurrency(item.unit_price)}
            />

            <Detail
              label="Tax Rate"
              value={`${item.tax_rate}%`}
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
                    item.status === "Active"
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
                      item.status === "Active"
                        ? "bg-emerald-400"
                        : "bg-slate-500"
                    }
                  `}
                />

                {item.status}
              </span>
            </div>
          </div>

          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">
              Description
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
              {item.description || (
                <span className="text-slate-600">
                  No description provided.
                </span>
              )}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Detail
              label="Created"
              value={formatDate(item.created_at)}
            />

            <Detail
              label="Last Updated"
              value={formatDate(item.updated_at)}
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

function Detail({ label, value }: DetailProps) {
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

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number(value));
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