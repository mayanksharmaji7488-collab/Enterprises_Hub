import { useEffect, useState, type FormEvent } from "react";
import { X } from "lucide-react";
import API_BASE_URL from "../../../config/api";

export interface ProductServiceOption {
  id: number;
  item_code: string;
  name: string;
  description: string | null;
  item_type: "Product" | "Service";
  unit: string;
  unit_price: number;
  tax_rate: number;
  status: "Active" | "Inactive";
}

export interface InvoiceItem {
  id: number;
  invoice_id: number;
  product_service_id: number | null;
  item_name: string;
  description: string | null;
  quantity: number;
  unit_price: number;
  discount_amount: number;
  tax_rate: number;
  tax_amount: number;
  line_total: number;
  created_at: string;
}

interface InvoiceItemFormData {
  product_service_id: string;
  item_name: string;
  description: string;
  quantity: string;
  unit_price: string;
  discount_amount: string;
  tax_rate: string;
}

interface InvoiceItemFormModalProps {
  open: boolean;
  invoiceId: number | null;
  invoiceItem: InvoiceItem | null;
  productsServices: ProductServiceOption[];
  submitting: boolean;
  error: string;
  onClose: () => void;
  onSubmit: (data: {
    invoice_id: number;
    product_service_id: number | null;
    item_name: string;
    description: string | null;
    quantity: number;
    unit_price: number;
    discount_amount: number;
    tax_rate: number;
    tax_amount: number;
    line_total: number;
  }) => void;
}

const emptyForm: InvoiceItemFormData = {
  product_service_id: "",
  item_name: "",
  description: "",
  quantity: "1",
  unit_price: "0",
  discount_amount: "0",
  tax_rate: "0",
};

const inputClass =
  "w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-sm text-white outline-none transition placeholder:text-slate-500 focus:border-blue-500 focus:ring-1 focus:ring-blue-500";

const labelClass =
  "mb-2 block text-sm font-medium text-slate-300";

const toNumber = (value: string) => {
  const number = Number(value);

  return Number.isFinite(number) ? number : 0;
};

const formatAmount = (value: number) => {
  return value.toFixed(2);
};

const getProductServiceValue = (
  productService: ProductServiceOption
) => {
  return `${productService.item_code} — ${productService.name}`;
};

const getTaxAmount = (
  taxableAmount: number,
  taxRate: number
) => {
  return (taxableAmount * taxRate) / 100;
};

const getLineTotal = (
  quantity: number,
  unitPrice: number,
  discountAmount: number,
  taxRate: number
) => {
  const grossAmount = quantity * unitPrice;
  const taxableAmount = Math.max(
    grossAmount - discountAmount,
    0
  );

  const taxAmount = getTaxAmount(
    taxableAmount,
    taxRate
  );

  return taxableAmount + taxAmount;
};

export default function InvoiceItemFormModal({
  open,
  invoiceId,
  invoiceItem,
  productsServices,
  submitting,
  error,
  onClose,
  onSubmit,
}: InvoiceItemFormModalProps) {
  const [form, setForm] =
    useState<InvoiceItemFormData>(emptyForm);

  const [validationError, setValidationError] =
    useState("");

  const [inventoryMap, setInventoryMap] = useState<
    Record<
      number,
      { current_stock: number; unit: string; is_low_stock: boolean }
    >
  >({});

  useEffect(() => {
    if (!open) {
      return;
    }

    const fetchInventoryStock = async () => {
      try {
        const token = localStorage.getItem("token");
        const res = await fetch(`${API_BASE_URL}/inventory`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json();
        if (res.ok && data.success && Array.isArray(data.inventory_items)) {
          const map: Record<
            number,
            { current_stock: number; unit: string; is_low_stock: boolean }
          > = {};
          for (const item of data.inventory_items) {
            map[item.product_service_id] = {
              current_stock: Number(item.current_stock),
              unit: item.unit,
              is_low_stock: Boolean(item.is_low_stock),
            };
          }
          setInventoryMap(map);
        }
      } catch (err) {
        console.warn("Could not fetch inventory stock in modal:", err);
      }
    };

    void fetchInventoryStock();
  }, [open]);

  useEffect(() => {
    if (!open) {
      return;
    }

    if (invoiceItem) {
      setForm({
        product_service_id:
          invoiceItem.product_service_id !== null
            ? String(invoiceItem.product_service_id)
            : "",
        item_name: invoiceItem.item_name,
        description:
          invoiceItem.description ?? "",
        quantity: String(invoiceItem.quantity),
        unit_price: String(invoiceItem.unit_price),
        discount_amount: String(
          invoiceItem.discount_amount
        ),
        tax_rate: String(invoiceItem.tax_rate),
      });
    } else {
      setForm(emptyForm);
    }

    setValidationError("");
  }, [open, invoiceItem]);

  if (!open || invoiceId === null) {
    return null;
  }

  const quantity = toNumber(form.quantity);
  const unitPrice = toNumber(form.unit_price);
  const discountAmount = toNumber(
    form.discount_amount
  );
  const taxRate = toNumber(form.tax_rate);

  const grossAmount =
    quantity * unitPrice;

  const taxableAmount = Math.max(
    grossAmount - discountAmount,
    0
  );

  const taxAmount = getTaxAmount(
    taxableAmount,
    taxRate
  );

  const lineTotal = getLineTotal(
    quantity,
    unitPrice,
    discountAmount,
    taxRate
  );

  const updateField = (
    field: keyof InvoiceItemFormData,
    value: string
  ) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setValidationError("");
  };

  const handleProductServiceChange = (
    value: string
  ) => {
    updateField(
      "product_service_id",
      value
    );

    if (!value) {
      return;
    }

    const selected =
      productsServices.find(
        (item) => String(item.id) === value
      );

    if (!selected) {
      return;
    }

    setForm((current) => ({
      ...current,
      product_service_id: value,
      item_name: selected.name,
      description:
        selected.description ?? "",
      unit_price: String(
        selected.unit_price
      ),
      tax_rate: String(
        selected.tax_rate
      ),
    }));

    setValidationError("");
  };

  const handleSubmit = (
    event: FormEvent
  ) => {
    event.preventDefault();

    const trimmedItemName =
      form.item_name.trim();

    if (!trimmedItemName) {
      setValidationError(
        "Item name is required."
      );
      return;
    }

    if (quantity <= 0) {
      setValidationError(
        "Quantity must be greater than zero."
      );
      return;
    }

    if (form.product_service_id) {
      const prodId = Number(form.product_service_id);
      const inv = inventoryMap[prodId];
      if (inv && quantity > inv.current_stock) {
        setValidationError(
          `Insufficient stock. Requested quantity (${quantity}) exceeds available stock (${inv.current_stock} ${inv.unit}).`
        );
        return;
      }
    }

    if (unitPrice < 0) {
      setValidationError(
        "Unit price cannot be negative."
      );
      return;
    }

    if (discountAmount < 0) {
      setValidationError(
        "Discount amount cannot be negative."
      );
      return;
    }

    if (discountAmount > grossAmount) {
      setValidationError(
        "Discount cannot exceed the gross amount."
      );
      return;
    }

    if (taxRate < 0 || taxRate > 100) {
      setValidationError(
        "Tax rate must be between 0 and 100."
      );
      return;
    }

    if (!Number.isFinite(taxAmount)) {
      setValidationError(
        "Invalid tax amount."
      );
      return;
    }

    if (!Number.isFinite(lineTotal)) {
      setValidationError(
        "Invalid line total."
      );
      return;
    }

    onSubmit({
      invoice_id: invoiceId,
      product_service_id:
        form.product_service_id
          ? Number(form.product_service_id)
          : null,
      item_name: trimmedItemName,
      description:
        form.description.trim() || null,
      quantity,
      unit_price: unitPrice,
      discount_amount: discountAmount,
      tax_rate: taxRate,
      tax_amount: Number(
        formatAmount(taxAmount)
      ),
      line_total: Number(
        formatAmount(lineTotal)
      ),
    });
  };

  return (
    <div className="fixed inset-0 z-60 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-950 shadow-2xl">

        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-blue-400">
              Invoice Item
            </p>

            <h2 className="mt-1 text-xl font-semibold text-white">
              {invoiceItem
                ? "Edit Invoice Item"
                : "Add Invoice Item"}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {invoiceItem
                ? "Update this invoice item."
                : "Add a product or service to this invoice."}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="rounded-lg p-2 text-slate-500 transition hover:bg-slate-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
          >
            <X size={22} />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={handleSubmit}
          className="overflow-y-auto"
        >
          <div className="space-y-6 p-6">

            {(validationError || error) && (
              <div className="rounded-xl border border-red-900/60 bg-red-950/30 px-4 py-3 text-sm text-red-300">
                {validationError || error}
              </div>
            )}

            {/* Product / Service */}
            <div>
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
                Item Information
              </h3>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

                <div className="md:col-span-2">
                  <label className={labelClass}>
                    Product / Service
                  </label>

                  <select
                    value={
                      form.product_service_id
                    }
                    onChange={(event) =>
                      handleProductServiceChange(
                        event.target.value
                      )
                    }
                    className={inputClass}
                    disabled={submitting}
                  >
                    <option value="">
                      Select product/service
                    </option>

                    {productsServices.map(
                      (item) => (
                        <option
                          key={item.id}
                          value={item.id}
                        >
                          {getProductServiceValue(
                            item
                          )}
                          {" — "}
                          ₹
                          {Number(
                            item.unit_price
                          ).toFixed(2)}
                          {item.status ===
                          "Inactive"
                            ? " (Inactive)"
                            : ""}
                        </option>
                      )
                    )}
                  </select>

                  <p className="mt-2 text-xs text-slate-500">
                    Selecting a product/service will
                    automatically fill its name,
                    description, price and tax rate.
                  </p>

                  {form.product_service_id &&
                    (() => {
                      const prodId = Number(form.product_service_id);
                      const inv = inventoryMap[prodId];
                      if (!inv) return null;
                      const isOutOfStock = inv.current_stock <= 0;
                      const exceeds = quantity > inv.current_stock;
                      return (
                        <div
                          className={`mt-2.5 flex items-center gap-2 rounded-xl p-2.5 text-xs font-medium border ${
                            isOutOfStock || exceeds
                              ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                              : inv.is_low_stock
                              ? "border-amber-500/30 bg-amber-500/10 text-amber-300"
                              : "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                          }`}
                        >
                          <span>📦 Inventory Stock:</span>
                          <span className="font-bold">
                            {inv.current_stock} {inv.unit}
                          </span>
                          {isOutOfStock ? (
                            <span className="text-rose-400 font-semibold">
                              (Out of Stock in Inventory)
                            </span>
                          ) : exceeds ? (
                            <span className="text-rose-400 font-semibold">
                              (Requested {quantity} exceeds available {inv.current_stock})
                            </span>
                          ) : inv.is_low_stock ? (
                            <span className="text-amber-400">
                              (Low Stock Warning)
                            </span>
                          ) : (
                            <span className="text-emerald-400">(Available)</span>
                          )}
                        </div>
                      );
                    })()}
                </div>

                <div>
                  <label className={labelClass}>
                    Item Name *
                  </label>

                  <input
                    type="text"
                    value={form.item_name}
                    onChange={(event) =>
                      updateField(
                        "item_name",
                        event.target.value
                      )
                    }
                    placeholder="Laptop Computer"
                    className={inputClass}
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Quantity *
                  </label>

                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={form.quantity}
                    onChange={(event) =>
                      updateField(
                        "quantity",
                        event.target.value
                      )
                    }
                    placeholder="1"
                    className={inputClass}
                    disabled={submitting}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className={labelClass}>
                    Description
                  </label>

                  <textarea
                    value={form.description}
                    onChange={(event) =>
                      updateField(
                        "description",
                        event.target.value
                      )
                    }
                    placeholder="Optional item description..."
                    rows={3}
                    className={`${inputClass} resize-none`}
                    disabled={submitting}
                  />
                </div>
              </div>
            </div>

            {/* Pricing */}
            <div>
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
                Pricing
              </h3>

              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">

                <div>
                  <label className={labelClass}>
                    Unit Price *
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={form.unit_price}
                    onChange={(event) =>
                      updateField(
                        "unit_price",
                        event.target.value
                      )
                    }
                    placeholder="0.00"
                    className={inputClass}
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Discount Amount
                  </label>

                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={
                      form.discount_amount
                    }
                    onChange={(event) =>
                      updateField(
                        "discount_amount",
                        event.target.value
                      )
                    }
                    placeholder="0.00"
                    className={inputClass}
                    disabled={submitting}
                  />
                </div>

                <div>
                  <label className={labelClass}>
                    Tax Rate (%)
                  </label>

                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={form.tax_rate}
                    onChange={(event) =>
                      updateField(
                        "tax_rate",
                        event.target.value
                      )
                    }
                    placeholder="18"
                    className={inputClass}
                    disabled={submitting}
                  />
                </div>
              </div>
            </div>

            {/* Calculation Summary */}
            <div>
              <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-slate-400">
                Calculation
              </h3>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">

                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                  <p className="text-xs uppercase tracking-wider text-slate-500">
                    Gross Amount
                  </p>

                  <p className="mt-1 text-lg font-semibold text-white">
                    ₹
                    {formatAmount(
                      grossAmount
                    )}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Quantity × Unit Price
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                  <p className="text-xs uppercase tracking-wider text-slate-500">
                    Discount
                  </p>

                  <p className="mt-1 text-lg font-semibold text-white">
                    ₹
                    {formatAmount(
                      discountAmount
                    )}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Discount applied
                  </p>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
                  <p className="text-xs uppercase tracking-wider text-slate-500">
                    Tax
                  </p>

                  <p className="mt-1 text-lg font-semibold text-white">
                    ₹
                    {formatAmount(
                      taxAmount
                    )}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    {formatAmount(taxRate)}%
                  </p>
                </div>

                <div className="rounded-xl border border-blue-900/40 bg-blue-950/20 p-4">
                  <p className="text-xs uppercase tracking-wider text-blue-400">
                    Line Total
                  </p>

                  <p className="mt-1 text-xl font-semibold text-white">
                    ₹
                    {formatAmount(
                      lineTotal
                    )}
                  </p>

                  <p className="mt-1 text-xs text-slate-500">
                    Net + Tax
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-end gap-3 border-t border-slate-800 bg-slate-950 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-900 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting
                ? "Saving..."
                : invoiceItem
                  ? "Update Item"
                  : "Add Item"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
