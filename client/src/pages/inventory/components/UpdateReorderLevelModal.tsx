import { X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

export type InventoryItemSummary = {
  id: number;
  product_service_id: number;
  item_code: string;
  name: string;
  unit: string;
  current_stock: number | string;
  reorder_level: number | string;
};

type UpdateReorderLevelModalProps = {
  open: boolean;
  item: InventoryItemSummary | null;
  onClose: () => void;
  onSuccess: () => void;
};

const API_BASE_URL = "http://localhost:5000/api";

export default function UpdateReorderLevelModal({
  open,
  item,
  onClose,
  onSuccess,
}: UpdateReorderLevelModalProps) {
  const [reorderLevel, setReorderLevel] = useState("0");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (open && item) {
      setReorderLevel(String(item.reorder_level || 0));
      setError("");
    }
  }, [open, item]);

  if (!open || !item) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const parsedLevel = Number(reorderLevel);
    if (!Number.isFinite(parsedLevel) || parsedLevel < 0) {
      setError("Reorder level must be a non-negative number.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      const token = localStorage.getItem("token");
      const response = await fetch(`${API_BASE_URL}/inventory/items/${item.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          reorder_level: parsedLevel,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to update reorder level.");
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update reorder level."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-2xl border border-gray-800 bg-gray-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-800 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Update Reorder Threshold
            </h2>
            <p className="mt-0.5 text-xs text-gray-400">
              Set minimum stock alert level for this product.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-gray-400 hover:bg-gray-800 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-lg border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-400">
              {error}
            </div>
          )}

          <div className="rounded-xl border border-gray-800 bg-gray-950/60 p-4 space-y-1.5 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-400">Product:</span>
              <span className="font-medium text-white">{item.name}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Item Code:</span>
              <span className="text-gray-300">{item.item_code}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-400">Current Stock:</span>
              <span className="font-semibold text-blue-400">
                {Number(item.current_stock).toLocaleString("en-IN")} {item.unit}
              </span>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              New Reorder Level ({item.unit})
            </label>
            <input
              type="number"
              min="0"
              step="any"
              value={reorderLevel}
              onChange={(e) => setReorderLevel(e.target.value)}
              required
              className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-2.5 text-white outline-none placeholder:text-gray-500 focus:border-blue-500"
              placeholder="e.g. 10"
            />
            <p className="mt-1.5 text-xs text-gray-400">
              When current stock falls to or below this quantity, a "Low Stock" alert will be flagged.
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-gray-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-gray-700 px-4 py-2.5 text-sm font-medium text-gray-300 hover:bg-gray-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {submitting ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
