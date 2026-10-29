import { ArrowDownLeft, ArrowUpRight, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

export type SupplierOption = {
  id: number;
  supplier_code: string;
  name: string;
  status: "Active" | "Inactive";
};

export type TrackedItemOption = {
  id: number;
  product_service_id: number;
  item_code: string;
  name: string;
  unit: string;
  current_stock: number | string;
  reorder_level: number | string;
};

type StockMovementModalProps = {
  open: boolean;
  inventoryItems: TrackedItemOption[];
  suppliers: SupplierOption[];
  initialItemId?: number | null;
  initialType?: "Stock In" | "Stock Out" | "Adjustment";
  onClose: () => void;
  onSuccess: () => void;
};

const API_BASE_URL = "http://localhost:5000/api";

export default function StockMovementModal({
  open,
  inventoryItems,
  suppliers,
  initialItemId = null,
  initialType = "Stock In",
  onClose,
  onSuccess,
}: StockMovementModalProps) {
  const [selectedItemId, setSelectedItemId] = useState<string>("");
  const [movementType, setMovementType] = useState<
    "Stock In" | "Stock Out" | "Adjustment"
  >(initialType);
  const [supplierId, setSupplierId] = useState<string>("");
  const [quantity, setQuantity] = useState<string>("");
  const [adjustmentTargetStock, setAdjustmentTargetStock] = useState<string>("");
  const [adjustmentMode, setAdjustmentMode] = useState<"delta" | "target">("delta");
  const [movementDate, setMovementDate] = useState<string>(
    new Date().toISOString().split("T")[0]
  );
  const [referenceNumber, setReferenceNumber] = useState<string>("");
  const [notes, setNotes] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string>("");

  useEffect(() => {
    if (open) {
      if (initialItemId) {
        setSelectedItemId(String(initialItemId));
      } else if (inventoryItems.length > 0 && !selectedItemId) {
        setSelectedItemId(String(inventoryItems[0].id));
      }

      setMovementType(initialType || "Stock In");
      setQuantity("");
      setAdjustmentTargetStock("");
      setReferenceNumber("");
      setNotes("");
      setError("");
      setMovementDate(new Date().toISOString().split("T")[0]);
    }
  }, [open, initialItemId, initialType, inventoryItems]);

  if (!open) return null;

  const currentItem = inventoryItems.find(
    (item) => String(item.id) === selectedItemId
  );
  const currentStock = currentItem ? Number(currentItem.current_stock) : 0;

  // Calculate live preview of new stock
  let calculatedChange = 0;
  let previewStock = currentStock;

  if (movementType === "Stock In") {
    const qty = Number(quantity);
    if (Number.isFinite(qty) && qty > 0) {
      calculatedChange = qty;
      previewStock = Number((currentStock + qty).toFixed(2));
    }
  } else if (movementType === "Stock Out") {
    const qty = Number(quantity);
    if (Number.isFinite(qty) && qty > 0) {
      calculatedChange = -qty;
      previewStock = Number((currentStock - qty).toFixed(2));
    }
  } else if (movementType === "Adjustment") {
    if (adjustmentMode === "target") {
      const target = Number(adjustmentTargetStock);
      if (Number.isFinite(target) && target >= 0) {
        calculatedChange = Number((target - currentStock).toFixed(2));
        previewStock = target;
      }
    } else {
      const delta = Number(quantity);
      if (Number.isFinite(delta) && delta !== 0) {
        calculatedChange = delta;
        previewStock = Number((currentStock + delta).toFixed(2));
      }
    }
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!selectedItemId) {
      setError("Please select an inventory item.");
      return;
    }

    if (calculatedChange === 0) {
      setError("Stock change quantity cannot be zero.");
      return;
    }

    if (previewStock < 0) {
      setError("New stock cannot be negative. Stock-out exceeds available stock.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      const token = localStorage.getItem("token");
      const payload = {
        inventory_item_id: Number(selectedItemId),
        supplier_id:
          movementType === "Stock In" && supplierId ? Number(supplierId) : null,
        movement_type: movementType,
        quantity_change: calculatedChange,
        movement_date: movementDate,
        reference_number: referenceNumber.trim() || null,
        notes: notes.trim() || null,
      };

      const response = await fetch(`${API_BASE_URL}/inventory/movements`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to record stock movement.");
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to record stock movement."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 overflow-y-auto">
      <div className="w-full max-w-xl rounded-2xl border border-gray-800 bg-gray-900 shadow-2xl my-8">
        <div className="flex items-center justify-between border-b border-gray-800 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Record Stock Movement
            </h2>
            <p className="mt-0.5 text-xs text-gray-400">
              Log stock reception, issue, or physical audit adjustment.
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

          {/* Movement Type Selector */}
          <div>
            <label className="block text-xs font-medium uppercase tracking-wide text-gray-400 mb-2">
              Movement Type
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setMovementType("Stock In")}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-sm font-medium transition border ${
                  movementType === "Stock In"
                    ? "border-emerald-500 bg-emerald-500/15 text-emerald-300"
                    : "border-gray-800 bg-gray-800/60 text-gray-400 hover:bg-gray-800"
                }`}
              >
                <ArrowDownLeft size={16} />
                Stock In
              </button>
              <button
                type="button"
                onClick={() => setMovementType("Stock Out")}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-sm font-medium transition border ${
                  movementType === "Stock Out"
                    ? "border-rose-500 bg-rose-500/15 text-rose-300"
                    : "border-gray-800 bg-gray-800/60 text-gray-400 hover:bg-gray-800"
                }`}
              >
                <ArrowUpRight size={16} />
                Stock Out
              </button>
              <button
                type="button"
                onClick={() => setMovementType("Adjustment")}
                className={`flex items-center justify-center gap-2 rounded-xl py-2.5 px-3 text-sm font-medium transition border ${
                  movementType === "Adjustment"
                    ? "border-purple-500 bg-purple-500/15 text-purple-300"
                    : "border-gray-800 bg-gray-800/60 text-gray-400 hover:bg-gray-800"
                }`}
              >
                <SlidersHorizontal size={16} />
                Adjustment
              </button>
            </div>
          </div>

          {/* Product Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              Select Product
            </label>
            <select
              value={selectedItemId}
              onChange={(e) => setSelectedItemId(e.target.value)}
              required
              className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-2.5 text-sm text-white outline-none focus:border-blue-500"
            >
              <option value="" disabled>
                -- Select tracked product --
              </option>
              {inventoryItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.item_code}) — Current: {item.current_stock} {item.unit}
                </option>
              ))}
            </select>
          </div>

          {/* Supplier (if Stock In) */}
          {movementType === "Stock In" && (
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                Supplier (Optional)
              </label>
              <select
                value={supplierId}
                onChange={(e) => setSupplierId(e.target.value)}
                className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-2.5 text-sm text-white outline-none focus:border-blue-500"
              >
                <option value="">-- No supplier / Direct procurement --</option>
                {suppliers
                  .filter((s) => s.status === "Active")
                  .map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.supplier_code})
                    </option>
                  ))}
              </select>
            </div>
          )}

          {/* Quantity Input */}
          {movementType === "Adjustment" ? (
            <div className="space-y-3">
              <div className="flex gap-4 text-xs text-gray-400">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="adjMode"
                    checked={adjustmentMode === "delta"}
                    onChange={() => setAdjustmentMode("delta")}
                    className="accent-purple-500"
                  />
                  Adjust By Delta (+ / -)
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="adjMode"
                    checked={adjustmentMode === "target"}
                    onChange={() => setAdjustmentMode("target")}
                    className="accent-purple-500"
                  />
                  Set Actual Physical Count
                </label>
              </div>

              {adjustmentMode === "target" ? (
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    Actual Count On-Hand ({currentItem?.unit || "units"})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={adjustmentTargetStock}
                    onChange={(e) => setAdjustmentTargetStock(e.target.value)}
                    required
                    placeholder={`e.g. ${currentStock}`}
                    className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-2.5 text-white outline-none focus:border-purple-500"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">
                    Quantity Delta ({currentItem?.unit || "units"})
                  </label>
                  <input
                    type="number"
                    step="any"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    required
                    placeholder="e.g. +5 or -3"
                    className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-2.5 text-white outline-none focus:border-purple-500"
                  />
                </div>
              )}
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                {movementType === "Stock In" ? "Quantity to Add" : "Quantity to Issue/Remove"}{" "}
                ({currentItem?.unit || "units"})
              </label>
              <input
                type="number"
                min="0.01"
                step="any"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                required
                placeholder="e.g. 10"
                className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-2.5 text-white outline-none focus:border-blue-500"
              />
            </div>
          )}

          {/* Live Preview Card */}
          {currentItem && (
            <div className="rounded-xl border border-gray-800 bg-gray-950/70 p-3.5">
              <div className="grid grid-cols-3 text-center divide-x divide-gray-800">
                <div>
                  <p className="text-xs text-gray-500">Current</p>
                  <p className="mt-1 text-sm font-semibold text-gray-300">
                    {currentStock} {currentItem.unit}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">Change</p>
                  <p
                    className={`mt-1 text-sm font-semibold ${
                      calculatedChange > 0
                        ? "text-emerald-400"
                        : calculatedChange < 0
                        ? "text-rose-400"
                        : "text-gray-400"
                    }`}
                  >
                    {calculatedChange > 0 ? `+${calculatedChange}` : calculatedChange}{" "}
                    {currentItem.unit}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-gray-500">New Result</p>
                  <p
                    className={`mt-1 text-sm font-bold ${
                      previewStock < 0
                        ? "text-rose-500"
                        : previewStock <= Number(currentItem.reorder_level)
                        ? "text-amber-400"
                        : "text-emerald-400"
                    }`}
                  >
                    {previewStock} {currentItem.unit}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Date and Reference Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                Movement Date
              </label>
              <input
                type="date"
                value={movementDate}
                onChange={(e) => setMovementDate(e.target.value)}
                required
                className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-2.5 text-sm text-white outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-300 mb-1.5">
                Reference Number
              </label>
              <input
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="e.g. PO-1024 / DC-584"
                className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-2.5 text-sm text-white outline-none placeholder:text-gray-500 focus:border-blue-500"
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1.5">
              Reason / Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Batch #49 arrival from vendor"
              className="w-full rounded-xl border border-gray-700 bg-gray-800 px-4 py-2 text-sm text-white outline-none placeholder:text-gray-500 focus:border-blue-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-gray-800">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-gray-700 px-4 py-2.5 text-sm font-medium text-gray-300 hover:bg-gray-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-500 disabled:opacity-50"
            >
              {submitting ? "Recording..." : "Record Movement"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
