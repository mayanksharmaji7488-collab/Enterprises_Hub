import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpDown,
  ArrowUpRight,
  Boxes,
  Building2,
  ChevronRight,
  Eye,
  History,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  Truck,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import DashboardLayout from "../../components/layout/DashboardLayout";
import DeleteInventoryItemModal from "./components/DeleteInventoryItemModal";
import DeleteSupplierModal from "./components/DeleteSupplierModal";
import InventoryItemFormModal from "./components/InventoryItemFormModal";
import StockMovementModal from "./components/StockMovementModal";
import SupplierFormModal, {
  type Supplier,
} from "./components/SupplierFormModal";
import SupplierViewModal from "./components/SupplierViewModal";
import UpdateReorderLevelModal, {
  type InventoryItemSummary,
} from "./components/UpdateReorderLevelModal";

export type InventoryItem = {
  id: number;
  product_service_id: number;
  current_stock: number | string;
  reorder_level: number | string;
  item_code: string;
  name: string;
  description: string | null;
  unit: string;
  unit_price: number | string;
  product_status: string;
  is_low_stock: boolean;
};

export type StockMovement = {
  id: number;
  inventory_item_id: number;
  supplier_id: number | null;
  movement_type: "Stock In" | "Stock Out" | "Adjustment";
  quantity_change: number | string;
  previous_stock: number | string;
  new_stock: number | string;
  movement_date: string;
  reference_number: string | null;
  notes: string | null;
  created_at: string;
  product_service_id: number;
  item_code: string;
  product_name: string;
  unit: string;
  supplier_code: string | null;
  supplier_name: string | null;
};

type InventorySummary = {
  tracked_items: number;
  low_stock_items: number;
  out_of_stock_items: number;
  stock_value: number | string;
};

type TabType = "items" | "movements" | "suppliers";
type StockFilter = "all" | "in_stock" | "low_stock" | "out_of_stock";
type MovementFilter = "all" | "Stock In" | "Stock Out" | "Adjustment";
type SupplierFilter = "all" | "Active" | "Inactive";

const API_BASE_URL = "http://localhost:5000/api";

export default function InventoryPage() {
  const [activeTab, setActiveTab] = useState<TabType>("items");

  // Data states
  const [inventoryItems, setInventoryItems] = useState<InventoryItem[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [summary, setSummary] = useState<InventorySummary>({
    tracked_items: 0,
    low_stock_items: 0,
    out_of_stock_items: 0,
    stock_value: 0,
  });

  // UI & loading states
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filters & searches
  const [search, setSearch] = useState("");
  const [stockFilter, setStockFilter] = useState<StockFilter>("all");
  const [movementFilter, setMovementFilter] = useState<MovementFilter>("all");
  const [supplierFilter, setSupplierFilter] = useState<SupplierFilter>("all");

  // Modals state
  const [itemFormOpen, setItemFormOpen] = useState(false);

  const [reorderModalOpen, setReorderModalOpen] = useState(false);
  const [selectedItemForReorder, setSelectedItemForReorder] =
    useState<InventoryItemSummary | null>(null);

  const [deleteItemModalOpen, setDeleteItemModalOpen] = useState(false);
  const [selectedItemForDelete, setSelectedItemForDelete] =
    useState<InventoryItemSummary | null>(null);

  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [movementInitialItemId, setMovementInitialItemId] = useState<
    number | null
  >(null);
  const [movementInitialType, setMovementInitialType] = useState<
    "Stock In" | "Stock Out" | "Adjustment"
  >("Stock In");

  const [supplierFormOpen, setSupplierFormOpen] = useState(false);
  const [selectedSupplierForEdit, setSelectedSupplierForEdit] =
    useState<Supplier | null>(null);

  const [supplierViewOpen, setSupplierViewOpen] = useState(false);
  const [selectedSupplierForView, setSelectedSupplierForView] =
    useState<Supplier | null>(null);

  const [deleteSupplierModalOpen, setDeleteSupplierModalOpen] = useState(false);
  const [selectedSupplierForDelete, setSelectedSupplierForDelete] =
    useState<Supplier | null>(null);

  // Fetch functions
  const fetchAllData = async () => {
    try {
      setLoading(true);
      setError("");

      const token = localStorage.getItem("token");
      const headers = { Authorization: `Bearer ${token}` };

      const [itemsRes, movementsRes, suppliersRes] = await Promise.all([
        fetch(`${API_BASE_URL}/inventory`, { headers }),
        fetch(`${API_BASE_URL}/inventory/movements`, { headers }),
        fetch(`${API_BASE_URL}/inventory/suppliers`, { headers }),
      ]);

      const [itemsData, movementsData, suppliersData] = await Promise.all([
        itemsRes.json(),
        movementsRes.json(),
        suppliersRes.json(),
      ]);

      if (!itemsRes.ok || !itemsData.success) {
        throw new Error(itemsData.message || "Failed to load inventory items.");
      }

      setInventoryItems(itemsData.inventory_items || []);
      setSummary(
        itemsData.summary || {
          tracked_items: 0,
          low_stock_items: 0,
          out_of_stock_items: 0,
          stock_value: 0,
        }
      );

      if (movementsRes.ok && movementsData.success) {
        setMovements(movementsData.movements || []);
      }

      if (suppliersRes.ok && suppliersData.success) {
        setSuppliers(suppliersData.suppliers || []);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load inventory data."
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAllData();
  }, []);

  // Filtered Items
  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return inventoryItems.filter((item) => {
      const matchesSearch =
        !query ||
        item.name.toLowerCase().includes(query) ||
        item.item_code.toLowerCase().includes(query);

      if (!matchesSearch) return false;

      const current = Number(item.current_stock);
      const reorder = Number(item.reorder_level);

      if (stockFilter === "out_of_stock") {
        return current === 0;
      }
      if (stockFilter === "low_stock") {
        return current > 0 && reorder > 0 && current <= reorder;
      }
      if (stockFilter === "in_stock") {
        return current > 0 && (reorder === 0 || current > reorder);
      }

      return true;
    });
  }, [inventoryItems, search, stockFilter]);

  // Filtered Movements
  const filteredMovements = useMemo(() => {
    const query = search.trim().toLowerCase();

    return movements.filter((m) => {
      const matchesSearch =
        !query ||
        m.product_name?.toLowerCase().includes(query) ||
        m.item_code?.toLowerCase().includes(query) ||
        m.reference_number?.toLowerCase().includes(query) ||
        m.supplier_name?.toLowerCase().includes(query);

      if (!matchesSearch) return false;

      if (movementFilter !== "all" && m.movement_type !== movementFilter) {
        return false;
      }

      return true;
    });
  }, [movements, search, movementFilter]);

  // Filtered Suppliers
  const filteredSuppliers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return suppliers.filter((s) => {
      const matchesSearch =
        !query ||
        s.name.toLowerCase().includes(query) ||
        s.supplier_code.toLowerCase().includes(query) ||
        s.phone?.toLowerCase().includes(query) ||
        s.email?.toLowerCase().includes(query);

      if (!matchesSearch) return false;

      if (supplierFilter !== "all" && s.status !== supplierFilter) {
        return false;
      }

      return true;
    });
  }, [suppliers, search, supplierFilter]);

  const formatCurrency = (value: number | string) =>
    Number(value || 0).toLocaleString("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    });

  const getStockStatus = (item: InventoryItem) => {
    const currentStock = Number(item.current_stock);
    const reorderLevel = Number(item.reorder_level);

    if (currentStock === 0) {
      return {
        label: "Out of Stock",
        className:
          "bg-rose-500/10 text-rose-400 border border-rose-500/20",
      };
    }

    if (
      item.is_low_stock ||
      (reorderLevel > 0 && currentStock <= reorderLevel)
    ) {
      return {
        label: "Low Stock",
        className:
          "bg-amber-500/10 text-amber-400 border border-amber-500/20",
      };
    }

    return {
      label: "In Stock",
      className:
        "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20",
    };
  };

  const openStockMovementForItem = (
    itemId: number,
    type: "Stock In" | "Stock Out" | "Adjustment" = "Stock In"
  ) => {
    setMovementInitialItemId(itemId);
    setMovementInitialType(type);
    setMovementModalOpen(true);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              Inventory Management
            </h1>
            <p className="mt-1 text-sm text-gray-400">
              Manage stock levels, suppliers, and traceable stock movements
              integrated with sales and procurement.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={fetchAllData}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-gray-700 bg-gray-800/80 px-4 py-2.5 text-sm font-medium text-gray-200 transition hover:bg-gray-700 disabled:opacity-50"
            >
              <RefreshCw
                size={16}
                className={loading ? "animate-spin text-blue-400" : ""}
              />
              Refresh
            </button>

            {activeTab === "items" && (
              <button
                type="button"
                onClick={() => setItemFormOpen(true)}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-500 shadow-lg shadow-blue-500/20"
              >
                <Plus size={17} />
                Add to Inventory
              </button>
            )}

            {activeTab === "movements" && (
              <button
                type="button"
                onClick={() => {
                  setMovementInitialItemId(null);
                  setMovementInitialType("Stock In");
                  setMovementModalOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-500 shadow-lg shadow-blue-500/20"
              >
                <Plus size={17} />
                Record Movement
              </button>
            )}

            {activeTab === "suppliers" && (
              <button
                type="button"
                onClick={() => {
                  setSelectedSupplierForEdit(null);
                  setSupplierFormOpen(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-500 shadow-lg shadow-blue-500/20"
              >
                <Plus size={17} />
                Add Supplier
              </button>
            )}
          </div>
        </div>

        {/* Global Error Banner */}
        {error && (
          <div className="flex items-start gap-3 rounded-xl border border-rose-500/20 bg-rose-500/10 p-4 text-sm text-rose-300">
            <XCircle size={18} className="mt-0.5 shrink-0" />
            <div>
              <p className="font-medium">Inventory System Notice</p>
              <p className="mt-0.5 text-rose-300/80">{error}</p>
            </div>
          </div>
        )}

        {/* KPI Metric Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/80 p-5 shadow-lg transition-all duration-200 hover:-translate-y-1 hover:border-slate-700">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Tracked Items
                </p>
                <p className="mt-2 text-3xl font-extrabold text-white tracking-tight">
                  {summary.tracked_items}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Active catalog products in stock
                </p>
              </div>
              <div className="rounded-2xl bg-blue-500/10 p-3 text-blue-400 border border-blue-500/20 shadow-inner">
                <Boxes size={22} />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/80 p-5 shadow-lg transition-all duration-200 hover:-translate-y-1 hover:border-slate-700">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Low Stock Alerts
                </p>
                <p className="mt-2 text-3xl font-extrabold text-amber-400 tracking-tight">
                  {summary.low_stock_items}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  At or below reorder threshold
                </p>
              </div>
              <div className="rounded-2xl bg-amber-500/10 p-3 text-amber-400 border border-amber-500/20 shadow-inner">
                <AlertTriangle size={22} />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/80 p-5 shadow-lg transition-all duration-200 hover:-translate-y-1 hover:border-slate-700">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Out of Stock
                </p>
                <p className="mt-2 text-3xl font-extrabold text-rose-400 tracking-tight">
                  {summary.out_of_stock_items}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Items with zero on-hand quantity
                </p>
              </div>
              <div className="rounded-2xl bg-rose-500/10 p-3 text-rose-400 border border-rose-500/20 shadow-inner">
                <XCircle size={22} />
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800/90 bg-slate-900/80 p-5 shadow-lg transition-all duration-200 hover:-translate-y-1 hover:border-slate-700">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Inventory Valuation
                </p>
                <p className="mt-2 text-2xl font-extrabold text-emerald-400 tracking-tight truncate">
                  {formatCurrency(summary.stock_value)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Current stock × unit price
                </p>
              </div>
              <div className="rounded-2xl bg-emerald-500/10 p-3 text-emerald-400 border border-emerald-500/20 shadow-inner">
                <Package size={22} />
              </div>
            </div>
          </div>
        </div>

        {/* Tab Navigation Navigation */}
        <div className="flex border-b border-gray-800 gap-8">
          <button
            type="button"
            onClick={() => {
              setActiveTab("items");
              setSearch("");
            }}
            className={`flex items-center gap-2 pb-3.5 text-sm font-medium transition border-b-2 ${
              activeTab === "items"
                ? "border-blue-500 text-blue-400"
                : "border-transparent text-gray-400 hover:text-gray-200"
            }`}
          >
            <Boxes size={18} />
            Stock Items
            <span className="ml-1 rounded-full bg-gray-800 px-2.5 py-0.5 text-xs text-gray-300">
              {inventoryItems.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("movements");
              setSearch("");
            }}
            className={`flex items-center gap-2 pb-3.5 text-sm font-medium transition border-b-2 ${
              activeTab === "movements"
                ? "border-blue-500 text-blue-400"
                : "border-transparent text-gray-400 hover:text-gray-200"
            }`}
          >
            <History size={18} />
            Stock Movements & Audit
            <span className="ml-1 rounded-full bg-gray-800 px-2.5 py-0.5 text-xs text-gray-300">
              {movements.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab("suppliers");
              setSearch("");
            }}
            className={`flex items-center gap-2 pb-3.5 text-sm font-medium transition border-b-2 ${
              activeTab === "suppliers"
                ? "border-blue-500 text-blue-400"
                : "border-transparent text-gray-400 hover:text-gray-200"
            }`}
          >
            <Building2 size={18} />
            Suppliers & Vendors
            <span className="ml-1 rounded-full bg-gray-800 px-2.5 py-0.5 text-xs text-gray-300">
              {suppliers.length}
            </span>
          </button>
        </div>

        {/* ============================================================== */}
        {/* TAB 1: STOCK ITEMS */}
        {/* ============================================================== */}
        {activeTab === "items" && (
          <div className="overflow-hidden rounded-2xl border border-gray-800 bg-gray-900 shadow-sm">
            {/* Table Filters and Search Header */}
            <div className="flex flex-col gap-4 border-b border-gray-800 p-5 lg:flex-row lg:items-center lg:justify-between">
              {/* Filter Pills */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setStockFilter("all")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                    stockFilter === "all"
                      ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                      : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  All ({inventoryItems.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStockFilter("in_stock")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                    stockFilter === "in_stock"
                      ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
                      : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  In Stock (
                  {
                    inventoryItems.filter((i) => {
                      const cur = Number(i.current_stock);
                      const reorder = Number(i.reorder_level);
                      return cur > 0 && (reorder === 0 || cur > reorder);
                    }).length
                  }
                  )
                </button>
                <button
                  type="button"
                  onClick={() => setStockFilter("low_stock")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                    stockFilter === "low_stock"
                      ? "bg-amber-600 text-white shadow-md shadow-amber-500/20"
                      : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  Low Stock ({summary.low_stock_items})
                </button>
                <button
                  type="button"
                  onClick={() => setStockFilter("out_of_stock")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                    stockFilter === "out_of_stock"
                      ? "bg-rose-600 text-white shadow-md shadow-rose-500/20"
                      : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  Out of Stock ({summary.out_of_stock_items})
                </button>
              </div>

              {/* Search Bar */}
              <div className="relative w-full lg:w-72">
                <Search
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search item code or name..."
                  className="w-full rounded-xl border border-gray-700 bg-gray-800/80 py-2 pl-10 pr-4 text-sm text-white outline-none placeholder:text-gray-500 focus:border-blue-500"
                />
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-20 text-sm text-gray-400">
                <RefreshCw size={20} className="animate-spin mr-2 text-blue-400" />
                Loading inventory items...
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
                <Package size={44} className="text-gray-600" />
                <h3 className="mt-3 text-base font-semibold text-gray-300">
                  {search
                    ? "No matching inventory products found"
                    : "No products in inventory yet"}
                </h3>
                <p className="mt-1 max-w-sm text-xs text-gray-500">
                  {search
                    ? "Try adjusting your search terms or filter selection."
                    : "Click 'Add to Inventory' above to start tracking catalog items."}
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] text-left">
                  <thead className="border-b border-gray-800 bg-gray-950/40">
                    <tr>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Product
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Stock Level
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Reorder Level
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Unit Price
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Valuation
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Status
                      </th>
                      <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Actions
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-800/80">
                    {filteredItems.map((item) => {
                      const stockStatus = getStockStatus(item);
                      const valuation =
                        Number(item.current_stock) * Number(item.unit_price);

                      return (
                        <tr
                          key={item.id}
                          className="transition hover:bg-gray-800/40"
                        >
                          <td className="px-5 py-4">
                            <p className="font-semibold text-white">
                              {item.name}
                            </p>
                            <p className="mt-0.5 text-xs font-mono text-gray-400">
                              {item.item_code}
                            </p>
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex items-baseline gap-1.5">
                              <span className="text-base font-bold text-white">
                                {Number(item.current_stock).toLocaleString(
                                  "en-IN"
                                )}
                              </span>
                              <span className="text-xs text-gray-400">
                                {item.unit}
                              </span>
                            </div>
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex items-center gap-1.5">
                              <span className="text-sm font-medium text-gray-300">
                                {Number(item.reorder_level).toLocaleString(
                                  "en-IN"
                                )}
                              </span>
                              <span className="text-xs text-gray-500">
                                {item.unit}
                              </span>
                            </div>
                          </td>

                          <td className="px-5 py-4 text-sm font-medium text-gray-300">
                            {formatCurrency(item.unit_price)}
                          </td>

                          <td className="px-5 py-4 text-sm font-semibold text-emerald-400">
                            {formatCurrency(valuation)}
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex rounded-full px-3 py-1 text-xs font-medium ${stockStatus.className}`}
                            >
                              {stockStatus.label}
                            </span>
                          </td>

                          <td className="px-5 py-4 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {/* Quick Stock Movement */}
                              <button
                                type="button"
                                title="Adjust or Add Stock"
                                onClick={() => openStockMovementForItem(item.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-blue-500/30 bg-blue-500/10 px-2.5 py-1.5 text-xs font-medium text-blue-300 hover:bg-blue-500/20"
                              >
                                <ArrowUpDown size={13} />
                                Adjust
                              </button>

                              {/* Edit Reorder */}
                              <button
                                type="button"
                                title="Set Reorder Alert Level"
                                onClick={() => {
                                  setSelectedItemForReorder(item);
                                  setReorderModalOpen(true);
                                }}
                                className="rounded-lg border border-gray-700 bg-gray-800 p-1.5 text-gray-300 hover:bg-gray-700 hover:text-white"
                              >
                                <SlidersHorizontal size={14} />
                              </button>

                              {/* Untrack */}
                              <button
                                type="button"
                                title="Untrack from Inventory"
                                onClick={() => {
                                  setSelectedItemForDelete(item);
                                  setDeleteItemModalOpen(true);
                                }}
                                className="rounded-lg border border-gray-700 bg-gray-800 p-1.5 text-rose-400 hover:bg-rose-500/15 hover:border-rose-500/30"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 2: STOCK MOVEMENTS & AUDIT */}
        {/* ============================================================== */}
        {activeTab === "movements" && (
          <div className="overflow-hidden rounded-2xl border border-gray-800 bg-gray-900 shadow-sm">
            {/* Filter and Search Bar */}
            <div className="flex flex-col gap-4 border-b border-gray-800 p-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMovementFilter("all")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                    movementFilter === "all"
                      ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                      : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  All Types ({movements.length})
                </button>
                <button
                  type="button"
                  onClick={() => setMovementFilter("Stock In")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                    movementFilter === "Stock In"
                      ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
                      : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  Stock In (
                  {movements.filter((m) => m.movement_type === "Stock In").length}
                  )
                </button>
                <button
                  type="button"
                  onClick={() => setMovementFilter("Stock Out")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                    movementFilter === "Stock Out"
                      ? "bg-rose-600 text-white shadow-md shadow-rose-500/20"
                      : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  Stock Out (
                  {
                    movements.filter((m) => m.movement_type === "Stock Out")
                      .length
                  }
                  )
                </button>
                <button
                  type="button"
                  onClick={() => setMovementFilter("Adjustment")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                    movementFilter === "Adjustment"
                      ? "bg-purple-600 text-white shadow-md shadow-purple-500/20"
                      : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  Adjustments (
                  {
                    movements.filter((m) => m.movement_type === "Adjustment")
                      .length
                  }
                  )
                </button>
              </div>

              <div className="relative w-full lg:w-72">
                <Search
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search item, ref #, or supplier..."
                  className="w-full rounded-xl border border-gray-700 bg-gray-800/80 py-2 pl-10 pr-4 text-sm text-white outline-none placeholder:text-gray-500 focus:border-blue-500"
                />
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-20 text-sm text-gray-400">
                <RefreshCw size={20} className="animate-spin mr-2 text-blue-400" />
                Loading stock audit history...
              </div>
            ) : filteredMovements.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
                <History size={44} className="text-gray-600" />
                <h3 className="mt-3 text-base font-semibold text-gray-300">
                  No stock movements recorded
                </h3>
                <p className="mt-1 max-w-sm text-xs text-gray-500">
                  Stock movements are automatically recorded when sales invoices
                  are processed or when you manually log stock in/out.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[950px] text-left">
                  <thead className="border-b border-gray-800 bg-gray-950/40">
                    <tr>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Date
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Product
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Type
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Quantity Change
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Stock Flow
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Supplier / Reference
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Reason & Notes
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-800/80">
                    {filteredMovements.map((m) => {
                      const qtyChange = Number(m.quantity_change);
                      const isPositive = qtyChange > 0;

                      return (
                        <tr
                          key={m.id}
                          className="transition hover:bg-gray-800/40"
                        >
                          <td className="px-5 py-4 text-sm text-gray-300 whitespace-nowrap">
                            {new Date(m.movement_date).toLocaleDateString(
                              "en-IN",
                              {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                              }
                            )}
                          </td>

                          <td className="px-5 py-4">
                            <p className="font-semibold text-white">
                              {m.product_name}
                            </p>
                            <p className="mt-0.5 text-xs font-mono text-gray-400">
                              {m.item_code}
                            </p>
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium border ${
                                m.movement_type === "Stock In"
                                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                                  : m.movement_type === "Stock Out"
                                  ? "border-rose-500/30 bg-rose-500/10 text-rose-300"
                                  : "border-purple-500/30 bg-purple-500/10 text-purple-300"
                              }`}
                            >
                              {m.movement_type === "Stock In" && (
                                <ArrowDownLeft size={13} />
                              )}
                              {m.movement_type === "Stock Out" && (
                                <ArrowUpRight size={13} />
                              )}
                              {m.movement_type === "Adjustment" && (
                                <SlidersHorizontal size={13} />
                              )}
                              {m.movement_type}
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <span
                              className={`text-sm font-bold ${
                                isPositive ? "text-emerald-400" : "text-rose-400"
                              }`}
                            >
                              {isPositive ? `+${qtyChange}` : qtyChange}{" "}
                              <span className="text-xs font-normal text-gray-400">
                                {m.unit}
                              </span>
                            </span>
                          </td>

                          <td className="px-5 py-4">
                            <div className="flex items-center gap-1.5 text-xs text-gray-400">
                              <span>{Number(m.previous_stock)}</span>
                              <ChevronRight size={13} className="text-gray-600" />
                              <span className="font-semibold text-white">
                                {Number(m.new_stock)}
                              </span>
                            </div>
                          </td>

                          <td className="px-5 py-4">
                            {m.supplier_name ? (
                              <div className="flex items-center gap-1.5 text-xs text-blue-300">
                                <Truck size={14} className="text-blue-400" />
                                <span>{m.supplier_name}</span>
                              </div>
                            ) : m.reference_number ? (
                              <span className="rounded bg-gray-800 px-2 py-0.5 font-mono text-xs text-gray-300 border border-gray-700">
                                {m.reference_number}
                              </span>
                            ) : (
                              <span className="text-xs text-gray-500">—</span>
                            )}
                          </td>

                          <td className="px-5 py-4 text-xs text-gray-300 max-w-xs truncate">
                            {m.notes || m.reference_number || "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* TAB 3: SUPPLIERS & VENDORS */}
        {/* ============================================================== */}
        {activeTab === "suppliers" && (
          <div className="overflow-hidden rounded-2xl border border-gray-800 bg-gray-900 shadow-sm">
            {/* Filter and Search Bar */}
            <div className="flex flex-col gap-4 border-b border-gray-800 p-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSupplierFilter("all")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                    supplierFilter === "all"
                      ? "bg-blue-600 text-white shadow-md shadow-blue-500/20"
                      : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  All ({suppliers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setSupplierFilter("Active")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                    supplierFilter === "Active"
                      ? "bg-emerald-600 text-white shadow-md shadow-emerald-500/20"
                      : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  Active ({suppliers.filter((s) => s.status === "Active").length})
                </button>
                <button
                  type="button"
                  onClick={() => setSupplierFilter("Inactive")}
                  className={`rounded-xl px-3.5 py-1.5 text-xs font-medium transition ${
                    supplierFilter === "Inactive"
                      ? "bg-gray-700 text-white"
                      : "bg-gray-800 text-gray-300 hover:bg-gray-700"
                  }`}
                >
                  Inactive (
                  {suppliers.filter((s) => s.status === "Inactive").length})
                </button>
              </div>

              <div className="relative w-full lg:w-72">
                <Search
                  size={17}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400"
                />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search supplier, email, phone..."
                  className="w-full rounded-xl border border-gray-700 bg-gray-800/80 py-2 pl-10 pr-4 text-sm text-white outline-none placeholder:text-gray-500 focus:border-blue-500"
                />
              </div>
            </div>

            {loading ? (
              <div className="flex items-center justify-center py-20 text-sm text-gray-400">
                <RefreshCw size={20} className="animate-spin mr-2 text-blue-400" />
                Loading suppliers...
              </div>
            ) : filteredSuppliers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-20 px-4 text-center">
                <Building2 size={44} className="text-gray-600" />
                <h3 className="mt-3 text-base font-semibold text-gray-300">
                  {search ? "No matching suppliers found" : "No suppliers yet"}
                </h3>
                <p className="mt-1 max-w-sm text-xs text-gray-500">
                  Register procurement suppliers and vendors to link directly with
                  incoming stock batches.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left">
                  <thead className="border-b border-gray-800 bg-gray-950/40">
                    <tr>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Supplier Code
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Company Name
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Contact Info
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Address
                      </th>
                      <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Status
                      </th>
                      <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-gray-400">
                        Actions
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-gray-800/80">
                    {filteredSuppliers.map((supplier) => (
                      <tr
                        key={supplier.id}
                        className="transition hover:bg-gray-800/40"
                      >
                        <td className="px-5 py-4 font-mono text-sm text-blue-400">
                          {supplier.supplier_code}
                        </td>

                        <td className="px-5 py-4">
                          <p className="font-semibold text-white">
                            {supplier.name}
                          </p>
                        </td>

                        <td className="px-5 py-4 text-xs space-y-1">
                          {supplier.email && (
                            <p className="text-gray-300">{supplier.email}</p>
                          )}
                          {supplier.phone && (
                            <p className="text-gray-400">{supplier.phone}</p>
                          )}
                          {!supplier.email && !supplier.phone && (
                            <span className="text-gray-500">—</span>
                          )}
                        </td>

                        <td className="px-5 py-4 text-xs text-gray-400 max-w-xs truncate">
                          {supplier.address || "—"}
                        </td>

                        <td className="px-5 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium border ${
                              supplier.status === "Active"
                                ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-400"
                                : "border-gray-700 bg-gray-800 text-gray-400"
                            }`}
                          >
                            {supplier.status}
                          </span>
                        </td>

                        <td className="px-5 py-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              title="View Profile"
                              onClick={() => {
                                setSelectedSupplierForView(supplier);
                                setSupplierViewOpen(true);
                              }}
                              className="rounded-lg border border-gray-700 bg-gray-800 p-1.5 text-gray-300 hover:bg-gray-700 hover:text-white"
                            >
                              <Eye size={14} />
                            </button>

                            <button
                              type="button"
                              title="Edit Supplier"
                              onClick={() => {
                                setSelectedSupplierForEdit(supplier);
                                setSupplierFormOpen(true);
                              }}
                              className="rounded-lg border border-gray-700 bg-gray-800 p-1.5 text-gray-300 hover:bg-gray-700 hover:text-white"
                            >
                              <Pencil size={14} />
                            </button>

                            <button
                              type="button"
                              title="Delete Supplier"
                              onClick={() => {
                                setSelectedSupplierForDelete(supplier);
                                setDeleteSupplierModalOpen(true);
                              }}
                              className="rounded-lg border border-gray-700 bg-gray-800 p-1.5 text-rose-400 hover:bg-rose-500/15 hover:border-rose-500/30"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* MODALS */}
        {/* ============================================================== */}

        {/* 1. Add Inventory Item Modal */}
        <InventoryItemFormModal
          open={itemFormOpen}
          onClose={() => setItemFormOpen(false)}
          onSuccess={fetchAllData}
        />

        {/* 2. Update Reorder Level Modal */}
        <UpdateReorderLevelModal
          open={reorderModalOpen}
          item={selectedItemForReorder}
          onClose={() => {
            setReorderModalOpen(false);
            setSelectedItemForReorder(null);
          }}
          onSuccess={fetchAllData}
        />

        {/* 3. Delete/Untrack Inventory Item Modal */}
        <DeleteInventoryItemModal
          open={deleteItemModalOpen}
          item={selectedItemForDelete}
          onClose={() => {
            setDeleteItemModalOpen(false);
            setSelectedItemForDelete(null);
          }}
          onSuccess={fetchAllData}
        />

        {/* 4. Record Stock Movement Modal */}
        <StockMovementModal
          open={movementModalOpen}
          inventoryItems={inventoryItems}
          suppliers={suppliers}
          initialItemId={movementInitialItemId}
          initialType={movementInitialType}
          onClose={() => {
            setMovementModalOpen(false);
            setMovementInitialItemId(null);
          }}
          onSuccess={fetchAllData}
        />

        {/* 5. Add / Edit Supplier Modal */}
        <SupplierFormModal
          open={supplierFormOpen}
          supplier={selectedSupplierForEdit}
          onClose={() => {
            setSupplierFormOpen(false);
            setSelectedSupplierForEdit(null);
          }}
          onSuccess={fetchAllData}
        />

        {/* 6. View Supplier Modal */}
        <SupplierViewModal
          open={supplierViewOpen}
          supplier={selectedSupplierForView}
          onClose={() => {
            setSupplierViewOpen(false);
            setSelectedSupplierForView(null);
          }}
          onEdit={(s) => {
            setSelectedSupplierForEdit(s);
            setSupplierFormOpen(true);
          }}
          onStockIn={(_s) => {
            setMovementInitialType("Stock In");
            setMovementModalOpen(true);
          }}
        />

        {/* 7. Delete Supplier Modal */}
        <DeleteSupplierModal
          open={deleteSupplierModalOpen}
          supplier={selectedSupplierForDelete}
          onClose={() => {
            setDeleteSupplierModalOpen(false);
            setSelectedSupplierForDelete(null);
          }}
          onSuccess={fetchAllData}
        />
      </div>
    </DashboardLayout>
  );
}
