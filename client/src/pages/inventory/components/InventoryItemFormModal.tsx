import { X } from "lucide-react";
import { useEffect, useState } from "react";
import type { FormEvent } from "react";

type InventoryProduct = {
  id: number;
  item_code: string;
  name: string;
  unit: string;
  unit_price: number | string;
  status: string;
  inventory_item_id: number | null;
};

type InventoryItemFormModalProps = {
  open: boolean;
  onClose: () => void;
  onSuccess: () => void;
};

const API_BASE_URL = "http://localhost:5000/api";

export default function InventoryItemFormModal({
  open,
  onClose,
  onSuccess,
}: InventoryItemFormModalProps) {
  const [products, setProducts] = useState<InventoryProduct[]>([]);
  const [productServiceId, setProductServiceId] = useState("");
  const [reorderLevel, setReorderLevel] = useState("0");
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;

    const fetchProducts = async () => {
      try {
        setLoadingProducts(true);
        setError("");

        const token = localStorage.getItem("token");
        const response = await fetch(`${API_BASE_URL}/inventory/products`, {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Failed to load products.");
        }

        setProducts(data.products || []);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to load products."
        );
      } finally {
        setLoadingProducts(false);
      }
    };

    fetchProducts();
  }, [open]);

  useEffect(() => {
    if (!open) {
      setProductServiceId("");
      setReorderLevel("0");
      setError("");
      setSubmitting(false);
    }
  }, [open]);

  if (!open) return null;

  const availableProducts = products.filter(
    (product) => product.inventory_item_id === null
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!productServiceId) {
      setError("Please select a product.");
      return;
    }

    const reorder = Number(reorderLevel);

    if (!Number.isFinite(reorder) || reorder < 0) {
      setError("Reorder level must be a non-negative number.");
      return;
    }

    try {
      setSubmitting(true);
      setError("");

      const token = localStorage.getItem("token");
      const response = await fetch(`${API_BASE_URL}/inventory/items`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          product_service_id: Number(productServiceId),
          reorder_level: reorder,
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "Failed to add inventory item."
        );
      }

      onSuccess();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to add inventory item."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-lg rounded-xl border border-gray-800 bg-gray-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-gray-800 px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Add to Inventory
            </h2>
            <p className="mt-1 text-sm text-gray-400">
              Start tracking stock for an existing product.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-2 text-gray-400 transition hover:bg-gray-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="space-y-5 px-6 py-6">
            {error && (
              <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
                {error}
              </div>
            )}

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-300">
                Product
              </label>

              <select
                value={productServiceId}
                onChange={(event) => setProductServiceId(event.target.value)}
                disabled={loadingProducts || submitting}
                className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2.5 text-sm text-white outline-none focus:border-gray-500 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <option value="">
                  {loadingProducts ? "Loading products..." : "Select a product"}
                </option>

                {availableProducts.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.item_code} — {product.name}
                  </option>
                ))}
              </select>

              {!loadingProducts && availableProducts.length === 0 && (
                <p className="mt-2 text-xs text-gray-500">
                  No products are currently available to add to inventory.
                </p>
              )}
            </div>

            <div>
              <label className="mb-2 block text-sm font-medium text-gray-300">
                Reorder Level
              </label>

              <input
                type="number"
                min="0"
                step="0.01"
                value={reorderLevel}
                onChange={(event) => setReorderLevel(event.target.value)}
                disabled={submitting}
                className="w-full rounded-lg border border-gray-700 bg-gray-800 px-3 py-2.5 text-sm text-white outline-none placeholder:text-gray-500 focus:border-gray-500 disabled:cursor-not-allowed disabled:opacity-60"
                placeholder="0"
              />

              <p className="mt-2 text-xs text-gray-500">
                When current stock reaches this level, the item will be
                marked as low stock.
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-3 border-t border-gray-800 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg border border-gray-700 px-4 py-2.5 text-sm font-medium text-gray-300 transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={
                submitting ||
                loadingProducts ||
                availableProducts.length === 0
              }
              className="rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Adding..." : "Add to Inventory"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
