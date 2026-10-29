import { Trash2, X } from "lucide-react";
import { useState } from "react";
import type { Supplier } from "./SupplierFormModal";

type DeleteSupplierModalProps = {
  open: boolean;
  supplier: Supplier | null;
  onClose: () => void;
  onSuccess: () => void;
};

const API_BASE_URL = "http://localhost:5000/api";

export default function DeleteSupplierModal({
  open,
  supplier,
  onClose,
  onSuccess,
}: DeleteSupplierModalProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  if (!open || !supplier) return null;

  const handleDelete = async () => {
    try {
      setDeleting(true);
      setError("");

      const token = localStorage.getItem("token");
      const response = await fetch(
        `${API_BASE_URL}/inventory/suppliers/${supplier.id}`,
        {
          method: "DELETE",
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to delete supplier.");
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete supplier."
      );
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-800 bg-gray-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-800 px-6 py-4">
          <div className="flex items-center gap-2 text-rose-400">
            <Trash2 size={20} />
            <h2 className="text-lg font-semibold text-white">Delete Supplier</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-800 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </div>
          )}

          <p className="text-sm text-gray-300">
            Are you sure you want to delete supplier{" "}
            <span className="font-semibold text-white">{supplier.name}</span> (
            <span className="font-mono text-gray-400">
              {supplier.supplier_code}
            </span>
            )?
          </p>
          <p className="text-xs text-gray-400">
            This action cannot be undone. If this supplier is linked to existing stock
            movements, you may need to mark them as Inactive instead.
          </p>

          <div className="flex justify-end gap-3 pt-3 border-t border-gray-800">
            <button
              type="button"
              onClick={onClose}
              disabled={deleting}
              className="rounded-xl border border-gray-700 px-4 py-2.5 text-sm font-medium text-gray-300 hover:bg-gray-800"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={deleting}
              className="rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50"
            >
              {deleting ? "Deleting..." : "Delete Supplier"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
