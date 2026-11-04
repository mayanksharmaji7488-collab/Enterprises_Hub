import { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Boxes,
  CircleDollarSign,
  Download,
  FileText,
  IndianRupee,
  RefreshCw,
  Minus,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";

import DashboardLayout from "../../components/layout/DashboardLayout";
import API_BASE_URL from "../../config/api";

interface AnalyticsSummary {
  total_revenue: string | number;
  total_collected: string | number;
  total_outstanding: string | number;
  total_invoices: number;
  inventory_value: string | number;
  low_stock_items: number;
  out_of_stock_items: number;
  payroll_cost: string | number;
  active_employees: number;
}

interface InvoiceStatusItem {
  status: string;
  count: number;
}

interface PayrollTrendItem {
  month: string;
  payroll_cost: string | number;
}

interface AttendanceSummary {
  present: number;
  absent: number;
  leave?: number;
  half_day?: number;
}

interface InventoryMovementSummary {
  stock_in: string | number;
  stock_out: string | number;
  total_movements: string | number;
}

interface RevenueTrendItem {
  month: string;
  revenue: string | number;
  collected: string | number;
  outstanding: string | number;
}

interface AnalyticsResponse {
  success: boolean;

  filters: {
    from: string;
    to: string;
  };

  summary: AnalyticsSummary;

  revenue_trend: RevenueTrendItem[];

  invoice_status: InvoiceStatusItem[];

  payroll_trend: PayrollTrendItem[];

  attendance: AttendanceSummary;

  inventory_movements: InventoryMovementSummary;

  message?: string;

  previous_summary: AnalyticsSummary;
  previous_filters: {
    from: string;
    to: string;
  };
}

const getAuthHeaders = (): Record<string, string> => {
  const token = localStorage.getItem("token");

  return token
    ? {
        Authorization: `Bearer ${token}`,
      }
    : {};
};

const formatCurrency = (value: string | number) => {
  const amount = Number(value);

  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
};

const formatNumber = (value: string | number) => {
  const amount = Number(value);

  return new Intl.NumberFormat("en-IN").format(
    Number.isFinite(amount) ? amount : 0,
  );
};

const getComparisonLabel = (
  currentValue: string | number,
  previousValue: string | number,
) => {
  const current = Number(currentValue) || 0;
  const previous = Number(previousValue) || 0;

  if (previous === 0) {
    return current === 0
      ? "No change vs previous period"
      : "No previous baseline";
  }

  const change = ((current - previous) / Math.abs(previous)) * 100;
  const prefix = change > 0 ? "+" : "";

  return `${prefix}${change.toFixed(1)}% vs previous period`;
};

export default function AnalyticsPage() {
  const today = new Date();

  const formatLocalDate = (date: Date) => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");

    return `${year}-${month}-${day}`;
  };

  const defaultFromDate = formatLocalDate(
    new Date(today.getFullYear(), today.getMonth(), 1),
  );

  const defaultToDate = formatLocalDate(today);

  const [fromDate, setFromDate] = useState(defaultFromDate);

  const [toDate, setToDate] = useState(defaultToDate);

  const [summary, setSummary] = useState<AnalyticsSummary | null>(null);

  const [previousSummary, setPreviousSummary] =
    useState<AnalyticsSummary | null>(null);

  const [previousFilters, setPreviousFilters] = useState<{
    from: string;
    to: string;
  } | null>(null);

  const [revenueTrend, setRevenueTrend] = useState<RevenueTrendItem[]>([]);

  const [invoiceStatus, setInvoiceStatus] = useState<InvoiceStatusItem[]>([]);

  const [payrollTrend, setPayrollTrend] = useState<PayrollTrendItem[]>([]);

  const [attendance, setAttendance] = useState<AttendanceSummary>({
    present: 0,
    absent: 0,
    leave: 0,
    half_day: 0,
  });

  const [inventoryMovements, setInventoryMovements] =
    useState<InventoryMovementSummary>({
      stock_in: 0,
      stock_out: 0,
      total_movements: 0,
    });

  type DatePreset = "today" | "last7days" | "thismonth" | "lastmonth";

  const applyDatePreset = (preset: DatePreset) => {
    const today = new Date();

    let startDate: Date;
    let endDate = new Date(today);

    switch (preset) {
      case "today":
        startDate = new Date(today);
        break;

      case "last7days":
        startDate = new Date(today);
        startDate.setDate(startDate.getDate() - 6);
        break;

      case "thismonth":
        startDate = new Date(today.getFullYear(), today.getMonth(), 1);
        break;

      case "lastmonth":
        startDate = new Date(today.getFullYear(), today.getMonth() - 1, 1);

        endDate = new Date(today.getFullYear(), today.getMonth(), 0);
        break;
    }

    setFromDate(formatLocalDate(startDate));
    setToDate(formatLocalDate(endDate));
  };

  const [loading, setLoading] = useState(true);

  const [error, setError] = useState("");

  const fetchAnalytics = async () => {
    setLoading(true);
    setError("");

    try {
      const query = new URLSearchParams({
        from: fromDate,
        to: toDate,
      });

      const response = await fetch(`${API_BASE_URL}/analytics?${query.toString()}`, {
        headers: {
          ...getAuthHeaders(),
        },
      });

      const result = (await response.json()) as AnalyticsResponse;

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to load analytics.");
      }

      setSummary(result.summary);

      setPreviousSummary(result.previous_summary || null);

      setPreviousFilters(result.previous_filters || null);

      setRevenueTrend(result.revenue_trend || []);

      setInvoiceStatus(result.invoice_status || []);

      setPayrollTrend(result.payroll_trend || []);

      setAttendance(
        result.attendance || {
          present: 0,
          absent: 0,
          leave: 0,
          half_day: 0,
        },
      );

      setInventoryMovements(
        result.inventory_movements || {
          stock_in: 0,
          stock_out: 0,
          total_movements: 0,
        },
      );
    } catch (err) {
      console.error("Analytics fetch error:", err);

      setError(
        err instanceof Error ? err.message : "Failed to load analytics.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnalytics();
  }, [fromDate, toDate]);

  const handleExportCsv = () => {
    if (!summary) {
      return;
    }

    const rows: (string | number)[][] = [
      [
        "Section",
        "Metric",
        "Period",
        "Value",
        "Revenue",
        "Collected",
        "Outstanding",
        "Count",
      ],
    ];

    const addSummaryRows = (
      label: string,
      data: AnalyticsSummary | null,
      period: string,
    ) => {
      if (!data) {
        return;
      }

      rows.push(
        [label, "Total Revenue", period, data.total_revenue],
        [label, "Total Collected", period, data.total_collected],
        [label, "Outstanding", period, data.total_outstanding],
        [label, "Total Invoices", period, data.total_invoices],
        [label, "Inventory Value", period, data.inventory_value],
        [label, "Low Stock Items", period, data.low_stock_items],
        [label, "Out of Stock", period, data.out_of_stock_items],
        [label, "Payroll Cost", period, data.payroll_cost],
        [label, "Active Employees", period, data.active_employees],
      );
    };

    const selectedPeriod = `${fromDate} to ${toDate}`;
    const comparisonPeriod = previousFilters
      ? `${previousFilters.from} to ${previousFilters.to}`
      : "Previous period";

    addSummaryRows("Selected Period", summary, selectedPeriod);
    addSummaryRows("Previous Period", previousSummary, comparisonPeriod);

    revenueTrend.forEach((item) => {
      rows.push([
        "Revenue Trend",
        "Monthly",
        item.month,
        "",
        item.revenue,
        item.collected,
        item.outstanding,
        "",
      ]);
    });

    invoiceStatus.forEach((item) => {
      rows.push([
        "Invoice Status",
        item.status,
        selectedPeriod,
        "",
        "",
        "",
        "",
        item.count,
      ]);
    });

    payrollTrend.forEach((item) => {
      rows.push([
        "Payroll Trend",
        "Monthly Payroll Cost",
        item.month,
        item.payroll_cost,
        "",
        "",
        "",
        "",
      ]);
    });

    rows.push(
      ["Attendance", "Present", selectedPeriod, attendance.present],
      ["Attendance", "Absent", selectedPeriod, attendance.absent],
      ["Attendance", "Leave", selectedPeriod, attendance.leave ?? 0],
      ["Attendance", "Half Day", selectedPeriod, attendance.half_day ?? 0],
    );

    rows.push(
      [
        "Inventory Movements",
        "Stock In",
        selectedPeriod,
        inventoryMovements.stock_in,
      ],
      [
        "Inventory Movements",
        "Stock Out",
        selectedPeriod,
        inventoryMovements.stock_out,
      ],
      [
        "Inventory Movements",
        "Total Movements",
        selectedPeriod,
        inventoryMovements.total_movements,
      ],
    );

    const csvContent =
      "\uFEFF" +
      rows
        .map((row) =>
          row
            .map((value) => `"${String(value ?? "").replace(/"/g, '""')}"`)
            .join(","),
        )
        .join("\r\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `enterprisehub-analytics-${fromDate}-to-${toDate}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const cards = [
    {
      title: "Total Revenue",
      value: summary ? formatCurrency(summary.total_revenue) : "—",
      comparison:
        summary && previousSummary
          ? getComparisonLabel(
              summary.total_revenue,
              previousSummary.total_revenue,
            )
          : null,
      icon: CircleDollarSign,
      type: "currency",
    },
    {
      title: "Total Collected",
      value: summary ? formatCurrency(summary.total_collected) : "—",
      comparison:
        summary && previousSummary
          ? getComparisonLabel(
              summary.total_collected,
              previousSummary.total_collected,
            )
          : null,
      icon: Wallet,
      type: "currency",
    },
    {
      title: "Outstanding",
      value: summary ? formatCurrency(summary.total_outstanding) : "—",
      comparison:
        summary && previousSummary
          ? getComparisonLabel(
              summary.total_outstanding,
              previousSummary.total_outstanding,
            )
          : null,
      icon: IndianRupee,
      type: "currency",
    },
    {
      title: "Total Invoices",
      value: summary ? formatNumber(summary.total_invoices) : "—",
      comparison:
        summary && previousSummary
          ? getComparisonLabel(
              summary.total_invoices,
              previousSummary.total_invoices,
            )
          : null,
      icon: FileText,
      type: "number",
    },
    {
      title: "Inventory Value",
      value: summary ? formatCurrency(summary.inventory_value) : "—",
      comparison: null,
      icon: Boxes,
      type: "currency",
    },
    {
      title: "Low Stock Items",
      value: summary ? formatNumber(summary.low_stock_items) : "—",
      comparison: null,
      icon: AlertTriangle,
      type: "number",
    },
    {
      title: "Out of Stock",
      value: summary ? formatNumber(summary.out_of_stock_items) : "—",
      comparison: null,
      icon: Activity,
      type: "number",
    },
    {
      title: "Payroll Cost",
      value: summary ? formatCurrency(summary.payroll_cost) : "—",
      comparison:
        summary && previousSummary
          ? getComparisonLabel(
              summary.payroll_cost,
              previousSummary.payroll_cost,
            )
          : null,
      icon: Wallet,
      type: "currency",
    },
    {
      title: "Active Employees",
      value: summary ? formatNumber(summary.active_employees) : "—",
      comparison: null,
      icon: Users,
      type: "number",
    },
  ];

  const maxRevenue = Math.max(
    ...revenueTrend.flatMap((item) => [
      Number(item.revenue) || 0,
      Number(item.collected) || 0,
      Number(item.outstanding) || 0,
    ]),
    1,
  );

  const totalInvoiceStatusCount = invoiceStatus.reduce(
    (total, item) => total + (Number(item.count) || 0),
    0,
  );

  const maxPayrollCost = Math.max(
    ...payrollTrend.map((item) => Number(item.payroll_cost) || 0),
    1,
  );

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white">Analytics</h1>

          <p className="mt-1 text-sm text-slate-400">
            Business performance, financial metrics, inventory, payroll, and
            workforce insights.
          </p>
        </div>

        {/* Date Filters */}
        <div className="rounded-2xl border border-slate-700 bg-slate-800 p-5">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_380px]">
            {/* Left Section */}
            <div className="flex flex-col justify-between gap-6">
              {/* Heading and Comparison Period */}
              <div>
                <h2 className="text-2xl font-semibold text-white">
                  Analytics Period
                </h2>

                {previousFilters && (
                  <p className="mt-2 text-sm text-indigo-300">
                    Comparison period:{" "}
                    {new Intl.DateTimeFormat("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    }).format(new Date(`${previousFilters.from}T00:00:00`))}
                    {" – "}
                    {new Intl.DateTimeFormat("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    }).format(new Date(`${previousFilters.to}T00:00:00`))}
                  </p>
                )}
              </div>

              {/* Quick Range Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs font-medium text-slate-400">
                  Quick range:
                </span>

                {(
                  [
                    ["Today", "today"],
                    ["Last 7 Days", "last7days"],
                    ["This Month", "thismonth"],
                    ["Last Month", "lastmonth"],
                  ] as const
                ).map(([label, preset]) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => applyDatePreset(preset)}
                    className="rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-indigo-500 hover:bg-indigo-500/10 hover:text-indigo-300"
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            {/* Right Section */}
            <div className="flex flex-col gap-5 border-t border-slate-700 pt-4 lg:border-l lg:border-t-0 lg:pl-5 lg:pt-0">
              {/* From and To Date Inputs */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex min-w-0 flex-col">
                  <label
                    htmlFor="analytics-from"
                    className="mb-1 block text-xs font-medium text-slate-400"
                  >
                    From
                  </label>

                  <input
                    id="analytics-from"
                    type="date"
                    value={fromDate}
                    max={toDate}
                    onChange={(event) => setFromDate(event.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>

                <div className="flex min-w-0 flex-col">
                  <label
                    htmlFor="analytics-to"
                    className="mb-1 block text-xs font-medium text-slate-400"
                  >
                    To
                  </label>

                  <input
                    id="analytics-to"
                    type="date"
                    value={toDate}
                    min={fromDate}
                    onChange={(event) => setToDate(event.target.value)}
                    className="w-full min-w-0 rounded-lg border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              {/* Refresh and Export Buttons */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void fetchAnalytics()}
                  disabled={loading}
                  title="Refresh analytics"
                  className="inline-flex h-42px flex-1 items-center justify-center gap-2 rounded-lg border border-slate-600 bg-slate-900 px-3 text-sm font-medium text-slate-300 transition hover:border-indigo-500 hover:bg-indigo-500/10 hover:text-indigo-300 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw
                    size={16}
                    className={loading ? "animate-spin" : ""}
                  />
                  {loading ? "Refreshing..." : "Refresh"}
                </button>

                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={loading || !summary}
                  className="inline-flex h-42px flex-1 items-center justify-center gap-2 rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 text-sm font-medium text-indigo-300 transition hover:bg-indigo-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Download size={16} />
                  Export CSV
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {/* KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((card) => {
            const Icon = card.icon;

            let currentComparisonValue: string | number | undefined;
            let previousComparisonValue: string | number | undefined;

            if (summary && previousSummary) {
              switch (card.title) {
                case "Total Revenue":
                  currentComparisonValue = summary.total_revenue;
                  previousComparisonValue = previousSummary.total_revenue;
                  break;

                case "Total Collected":
                  currentComparisonValue = summary.total_collected;
                  previousComparisonValue = previousSummary.total_collected;
                  break;

                case "Outstanding":
                  currentComparisonValue = summary.total_outstanding;
                  previousComparisonValue = previousSummary.total_outstanding;
                  break;

                case "Total Invoices":
                  currentComparisonValue = summary.total_invoices;
                  previousComparisonValue = previousSummary.total_invoices;
                  break;

                case "Payroll Cost":
                  currentComparisonValue = summary.payroll_cost;
                  previousComparisonValue = previousSummary.payroll_cost;
                  break;
              }
            }

            const currentNumber = Number(currentComparisonValue) || 0;
            const previousNumber = Number(previousComparisonValue) || 0;
            const difference = currentNumber - previousNumber;
            const noChange = difference === 0;

            const hasComparisonValues =
              currentComparisonValue !== undefined &&
              previousComparisonValue !== undefined;

            const hasPreviousBaseline = previousNumber !== 0;

            const canShowTrend =
              hasComparisonValues && (hasPreviousBaseline || noChange);

            const TrendIcon = !canShowTrend
              ? null
              : noChange
                ? Minus
                : difference > 0
                  ? TrendingUp
                  : TrendingDown;

            const isInverseMetric =
              card.title === "Outstanding" || card.title === "Payroll Cost";

            const isFavorable = isInverseMetric
              ? difference < 0
              : difference > 0;

            const comparisonColor =
              !canShowTrend || noChange
                ? "text-slate-400"
                : isFavorable
                  ? "text-emerald-400"
                  : "text-rose-400";

            return (
              <div
                key={card.title}
                className="rounded-2xl border border-slate-700 bg-slate-800 p-5"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-sm text-slate-400">{card.title}</p>

                    <p className="mt-2 text-2xl font-bold text-white">
                      {loading ? "..." : card.value}
                    </p>

                    {!loading && card.comparison && (
                      <div
                        className={`mt-2 flex items-center gap-1 text-xs font-medium ${comparisonColor}`}
                      >
                        {TrendIcon && (
                          <TrendIcon size={14} aria-hidden="true" />
                        )}

                        <span>{card.comparison}</span>
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl bg-slate-700 p-3">
                    <Icon size={20} className="text-slate-200" />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Revenue Trend */}
        <div className="rounded-2xl border border-slate-700 bg-slate-800 p-5">
          <div>
            <h2 className="text-lg font-semibold text-white">Revenue Trend</h2>

            <p className="mt-1 text-sm text-slate-400">
              Monthly revenue, collected amount, and outstanding balance.
            </p>
          </div>

          {loading ? (
            <div className="mt-6 flex h-64 items-center justify-center rounded-xl border border-slate-700 bg-slate-900/50">
              <p className="text-sm text-slate-500">Loading revenue trend...</p>
            </div>
          ) : revenueTrend.length === 0 ? (
            <div className="mt-6 flex h-64 items-center justify-center rounded-xl border border-slate-700 bg-slate-900/50">
              <p className="text-sm text-slate-500">
                No revenue data available for this period.
              </p>
            </div>
          ) : (
            <div className="mt-6">
              {/* Chart Legend */}
              <div className="mb-5 flex flex-wrap gap-4 text-xs text-slate-400">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />
                  Revenue
                </div>

                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                  Collected
                </div>

                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
                  Outstanding
                </div>
              </div>

              {/* Grouped Monthly Bars */}
              <div className="flex h-72 items-end gap-4 overflow-x-auto pb-8">
                {revenueTrend.map((item) => {
                  const revenue = Number(item.revenue) || 0;
                  const collected = Number(item.collected) || 0;
                  const outstanding = Number(item.outstanding) || 0;

                  const getBarHeight = (value: number) =>
                    value > 0
                      ? `${Math.max((value / maxRevenue) * 100, 2)}%`
                      : "0%";

                  return (
                    <div
                      key={item.month}
                      className="flex min-w-112px flex-1 flex-col items-center justify-end"
                    >
                      <div className="flex h-52 w-full items-end justify-center gap-1.5">
                        <div
                          className="w-5 rounded-t-md bg-blue-500 transition-all duration-500 hover:bg-blue-400"
                          style={{ height: getBarHeight(revenue) }}
                          title={`Revenue: ${formatCurrency(revenue)}`}
                        />

                        <div
                          className="w-5 rounded-t-md bg-emerald-500 transition-all duration-500 hover:bg-emerald-400"
                          style={{ height: getBarHeight(collected) }}
                          title={`Collected: ${formatCurrency(collected)}`}
                        />

                        <div
                          className="w-5 rounded-t-md bg-amber-500 transition-all duration-500 hover:bg-amber-400"
                          style={{ height: getBarHeight(outstanding) }}
                          title={`Outstanding: ${formatCurrency(outstanding)}`}
                        />
                      </div>

                      <div className="mt-3 text-xs font-medium text-slate-500">
                        {item.month}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Invoice Status + Payroll Trend */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* Invoice Status */}
          <div className="rounded-2xl border border-slate-700 bg-slate-800 p-5">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Invoice Status
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Breakdown of invoices by their current status.
              </p>
            </div>

            {loading ? (
              <div className="mt-6 flex h-56 items-center justify-center rounded-xl border border-slate-700 bg-slate-900/50">
                <p className="text-sm text-slate-500">
                  Loading invoice status...
                </p>
              </div>
            ) : invoiceStatus.length === 0 ? (
              <div className="mt-6 flex h-56 items-center justify-center rounded-xl border border-slate-700 bg-slate-900/50">
                <p className="text-sm text-slate-500">
                  No invoice status data available for this period.
                </p>
              </div>
            ) : (
              <div className="mt-6">
                <div className="mb-6 flex flex-col items-center">
                  <div className="flex h-36 w-36 items-center justify-center rounded-full border-8 border-slate-700">
                    <div className="text-center">
                      <p className="text-3xl font-bold text-white">
                        {formatNumber(totalInvoiceStatusCount)}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Total Invoices
                      </p>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  {invoiceStatus.map((item) => {
                    const count = Number(item.count) || 0;

                    const percentage =
                      totalInvoiceStatusCount > 0
                        ? (count / totalInvoiceStatusCount) * 100
                        : 0;

                    const statusClass =
                      item.status === "Paid"
                        ? "bg-emerald-500"
                        : item.status === "Partially Paid"
                          ? "bg-amber-500"
                          : item.status === "Overdue"
                            ? "bg-red-500"
                            : item.status === "Sent"
                              ? "bg-blue-500"
                              : item.status === "Cancelled"
                                ? "bg-slate-500"
                                : "bg-slate-400";

                    return (
                      <div
                        key={item.status}
                        className="rounded-xl border border-slate-700 bg-slate-900/50 p-3"
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3">
                            <span
                              className={`h-3 w-3 rounded-full ${statusClass}`}
                            />

                            <span className="text-sm font-medium text-slate-200">
                              {item.status}
                            </span>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-sm font-semibold text-white">
                              {count}
                            </span>

                            <span className="w-14 text-right text-xs text-slate-500">
                              {percentage.toFixed(1)}%
                            </span>
                          </div>
                        </div>

                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-700">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${statusClass}`}
                            style={{
                              width: `${percentage}%`,
                            }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Payroll Trend */}
          <div className="rounded-2xl border border-slate-700 bg-slate-800 p-5">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Payroll Trend
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Monthly payroll cost across the selected period.
              </p>
            </div>

            {loading ? (
              <div className="mt-6 flex h-56 items-center justify-center rounded-xl border border-slate-700 bg-slate-900/50">
                <p className="text-sm text-slate-500">
                  Loading payroll trend...
                </p>
              </div>
            ) : payrollTrend.length === 0 ? (
              <div className="mt-6 flex h-56 items-center justify-center rounded-xl border border-slate-700 bg-slate-900/50">
                <p className="text-sm text-slate-500">
                  No payroll data available for this period.
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                {payrollTrend.map((item) => {
                  const payrollCost = Number(item.payroll_cost) || 0;

                  const percentage = (payrollCost / maxPayrollCost) * 100;

                  return (
                    <div
                      key={item.month}
                      className="rounded-xl border border-slate-700 bg-slate-900/50 p-4"
                    >
                      <div className="mb-3 flex items-center justify-between gap-4">
                        <span className="text-sm font-medium text-slate-200">
                          {item.month}
                        </span>

                        <span className="text-sm font-semibold text-white">
                          {formatCurrency(payrollCost)}
                        </span>
                      </div>

                      <div className="h-3 overflow-hidden rounded-full bg-slate-700">
                        <div
                          className="h-full rounded-full bg-purple-500 transition-all"
                          style={{
                            width: `${percentage}%`,
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Attendance + Inventory */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* Attendance Summary */}
          <div className="rounded-2xl border border-slate-700 bg-slate-800 p-5">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Attendance Summary
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Attendance recorded during the selected period.
              </p>
            </div>

            {loading ? (
              <div className="mt-6 flex h-48 items-center justify-center rounded-xl border border-slate-700 bg-slate-900/50">
                <p className="text-sm text-slate-500">Loading attendance...</p>
              </div>
            ) : (
              <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-400">Present</span>

                    <span className="rounded-full bg-emerald-500/10 px-3 py-1 text-xs font-medium text-emerald-400">
                      Present
                    </span>
                  </div>

                  <p className="mt-3 text-3xl font-bold text-white">
                    {formatNumber(attendance.present)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-400">Absent</span>

                    <span className="rounded-full bg-red-500/10 px-3 py-1 text-xs font-medium text-red-400">
                      Absent
                    </span>
                  </div>

                  <p className="mt-3 text-3xl font-bold text-white">
                    {formatNumber(attendance.absent)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-400">Leave</span>

                    <span className="rounded-full bg-blue-500/10 px-3 py-1 text-xs font-medium text-blue-400">
                      Leave
                    </span>
                  </div>

                  <p className="mt-3 text-3xl font-bold text-white">
                    {formatNumber(attendance.leave || 0)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-5">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-400">Half Day</span>

                    <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-400">
                      Half Day
                    </span>
                  </div>

                  <p className="mt-3 text-3xl font-bold text-white">
                    {formatNumber(attendance.half_day || 0)}
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Inventory Movements */}
          <div className="rounded-2xl border border-slate-700 bg-slate-800 p-5">
            <div>
              <h2 className="text-lg font-semibold text-white">
                Inventory Movements
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Inventory movement quantities recorded during the selected
                period.
              </p>
            </div>

            {loading ? (
              <div className="mt-6 flex h-48 items-center justify-center rounded-xl border border-slate-700 bg-slate-900/50">
                <p className="text-sm text-slate-500">
                  Loading inventory movements...
                </p>
              </div>
            ) : (
              <div className="mt-6 space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900/50 p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/10 text-sm font-bold text-emerald-400">
                      +
                    </span>

                    <div>
                      <p className="text-sm font-medium text-white">Stock In</p>

                      <p className="mt-1 text-xs text-slate-500">
                        Quantity added to inventory
                      </p>
                    </div>
                  </div>

                  <span className="text-lg font-bold text-white">
                    {formatNumber(inventoryMovements.stock_in)}
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-slate-700 bg-slate-900/50 p-4">
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/10 text-sm font-bold text-amber-400">
                      -
                    </span>

                    <div>
                      <p className="text-sm font-medium text-white">
                        Stock Out
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        Quantity removed from inventory
                      </p>
                    </div>
                  </div>

                  <span className="text-lg font-bold text-white">
                    {formatNumber(inventoryMovements.stock_out)}
                  </span>
                </div>

                <div className="rounded-xl border border-slate-700 bg-slate-900/50 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-300">
                      Total Movements
                    </span>

                    <span className="text-xl font-bold text-white">
                      {formatNumber(inventoryMovements.total_movements)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
