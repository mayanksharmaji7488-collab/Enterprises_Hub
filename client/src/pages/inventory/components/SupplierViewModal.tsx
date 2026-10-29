import {
  Building2,
  Calendar,
  Mail,
  MapPin,
  Pencil,
  Phone,
  PlusCircle,
  X,
} from "lucide-react";
import type { Supplier } from "./SupplierFormModal";

type SupplierViewModalProps = {
  open: boolean;
  supplier: Supplier | null;
  onClose: () => void;
  onEdit: (supplier: Supplier) => void;
  onStockIn: (supplier: Supplier) => void;
};

export default function SupplierViewModal({
  open,
  supplier,
  onClose,
  onEdit,
  onStockIn,
}: SupplierViewModalProps) {
  if (!open || !supplier) return null;

  const formatDate = (dateString?: string) => {
    if (!dateString) return "—";
    try {
      return new Date(dateString).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });
    } catch {
      return dateString;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-gray-800 bg-gray-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-800 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-blue-500/10 p-2.5 text-blue-400">
              <Building2 size={22} />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-white">
                {supplier.name}
              </h2>
              <span className="font-mono text-xs text-gray-400">
                {supplier.supplier_code}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-800 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-5">
          <div className="flex items-center justify-between rounded-xl border border-gray-800 bg-gray-950/60 p-4">
            <span className="text-sm text-gray-400">Status</span>
            <span
              className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${
                supplier.status === "Active"
                  ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                  : "bg-gray-700 text-gray-300"
              }`}
            >
              {supplier.status}
            </span>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-start gap-3 text-gray-300">
              <Mail size={17} className="text-gray-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-gray-500">Email Address</p>
                <p className="font-medium text-white">{supplier.email || "—"}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 text-gray-300">
              <Phone size={17} className="text-gray-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-gray-500">Phone</p>
                <p className="font-medium text-white">{supplier.phone || "—"}</p>
              </div>
            </div>

            <div className="flex items-start gap-3 text-gray-300">
              <MapPin size={17} className="text-gray-500 mt-0.5 shrink-0" />
              <div>
                <p className="text-xs text-gray-500">Address</p>
                <p className="font-medium text-white whitespace-pre-line">
                  {supplier.address || "—"}
                </p>
              </div>
            </div>

            {supplier.created_at && (
              <div className="flex items-start gap-3 text-gray-300">
                <Calendar size={17} className="text-gray-500 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs text-gray-500">Partner Since</p>
                  <p className="font-medium text-white">
                    {formatDate(supplier.created_at)}
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-gray-800">
            <button
              type="button"
              onClick={() => {
                onClose();
                onStockIn(supplier);
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20"
            >
              <PlusCircle size={15} />
              Receive Stock
            </button>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(supplier);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gray-700 bg-gray-800 px-4 py-2 text-xs font-medium text-gray-200 hover:bg-gray-700"
              >
                <Pencil size={14} />
                Edit
              </button>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-gray-700 px-4 py-2 text-xs font-medium text-gray-300 hover:bg-gray-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
