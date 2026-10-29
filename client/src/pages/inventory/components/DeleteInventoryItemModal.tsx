import { AlertTriangle, Trash2, X } from "lucide-react";
import { useState } from "react";
import type { InventoryItemSummary } from "./UpdateReorderLevelModal";

type DeleteInventoryItemModalProps = {
  open: boolean;
  item: InventoryItemSummary | null;
  onClose: () => void;
  onSuccess: () => void;
};

const API_BASE_URL = "http://localhost:5000/api";

export default function DeleteInventoryItemModal({
  open,
  item,
  onClose,
  onSuccess,
}: DeleteInventoryItemModalProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  if (!open || !item) return null;

  const handleDelete = async () => {
    try {
      setDeleting(true);
      setError("");

      const token = localStorage.getItem("token");
      const response = await fetch(`${API_BASE_URL}/inventory/items/${item.id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to remove item from inventory.");
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to remove item from inventory."
      );
    } finally {
      setDeleting(false);
    }
  };

  const hasStock = Number(item.current_stock) > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-800 bg-gray-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-800 px-6 py-4">
          <div className="flex items-center gap-2 text-rose-400">
            <Trash2 size={20} />
            <h2 className="text-lg font-semibold text-white">
              Untrack Inventory Item
            </h2>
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
            Are you sure you want to stop tracking stock for{" "}
            <span className="font-semibold text-white">{item.name}</span> (
            <span className="font-mono text-gray-400">{item.item_code}</span>)?
          </p>

          {hasStock && (
            <div className="flex items-start gap-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3.5 text-xs text-amber-300">
              <AlertTriangle size={18} className="shrink-0 mt-0.5" />
              <div>
                <span className="font-medium">Active Stock Warning:</span>
                <p className="mt-0.5 text-amber-300/80">
                  This item currently has{" "}
                  <span className="font-semibold">
                    {Number(item.current_stock).toLocaleString("en-IN")}{" "}
                    {item.unit}
                  </span>{" "}
                  remaining. Removing it will delete its inventory tracking and
                  associated stock audit history. The product in your catalog will
                  remain intact.
                </p>
              </div>
            </div>
          )}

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
              {deleting ? "Removing..." : "Untrack Item"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
