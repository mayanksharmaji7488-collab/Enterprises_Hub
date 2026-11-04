import { useEffect, useState } from "react";
import {
  Activity,
  CalendarDays,
  CircleDollarSign,
  Download,
  FileText,
  RefreshCw,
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

interface RevenueTrendItem {
  month: string;
  revenue: string | number;
  collected: string | number;
  outstanding: string | number;
}

interface InvoiceStatusItem {
  status: string;
  count: number;
}

interface PayrollTrendItem {
  month: string;
  net_payroll: string | number;
  gross_payroll: string | number;
  allowances: string | number;
  deductions: string | number;
}

interface AttendanceSummary {
  present: number;
  absent: number;
  leave: number;
  half_day: number;
}

interface InventoryMovementSummary {
  stock_in: string | number;
  stock_out: string | number;
  total_movements: number;
}

interface ReportsApiResponse {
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
}

type ReportType =
  | "summary"
  | "revenue"
  | "invoices"
  | "payroll"
  | "attendance"
  | "inventory";

const reportOptions: { label: string; value: ReportType }[] = [
  { label: "Business Summary", value: "summary" },
  { label: "Revenue Report", value: "revenue" },
  { label: "Invoice Status Report", value: "invoices" },
  { label: "Payroll Report", value: "payroll" },
  { label: "Attendance Report", value: "attendance" },
  { label: "Inventory Movement Report", value: "inventory" },
];

const getAuthHeaders = (): Record<string, string> => {
  const token = localStorage.getItem("token");

  return token
    ? { Authorization: `Bearer ${token}` }
    : {};
};

const formatLocalDate = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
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

const formatDate = (value: string) => {
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T00:00:00`));
};

export default function ReportsPage() {
  const today = new Date();

  const [fromDate, setFromDate] = useState(
    formatLocalDate(
      new Date(today.getFullYear(), today.getMonth(), 1),
    ),
  );

  const [toDate, setToDate] = useState(formatLocalDate(today));

  const [reportType, setReportType] =
    useState<ReportType>("summary");

  const [reportData, setReportData] =
    useState<ReportsApiResponse | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchReportData = async () => {
    if (!fromDate || !toDate || fromDate > toDate) {
      setError("Please select a valid date range.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const query = new URLSearchParams({
        from: fromDate,
        to: toDate,
      });

      const response = await fetch(
        `${API_BASE_URL}/analytics?${query.toString()}`,
        {
          headers: getAuthHeaders(),
        },
      );

      const result =
        (await response.json()) as ReportsApiResponse & {
          message?: string;
        };

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to generate report.",
        );
      }

      setReportData(result);
    } catch (err) {
      console.error("Reports fetch error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Failed to generate report.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchReportData();
  }, [fromDate, toDate]);

  const summary = reportData?.summary;

  const summaryCards = summary
    ? [
        {
          title: "Total Revenue",
          value: formatCurrency(summary.total_revenue),
          icon: CircleDollarSign,
        },
        {
          title: "Total Collected",
          value: formatCurrency(summary.total_collected),
          icon: Wallet,
        },
        {
          title: "Outstanding",
          value: formatCurrency(summary.total_outstanding),
          icon: Activity,
        },
        {
          title: "Total Invoices",
          value: formatNumber(summary.total_invoices),
          icon: FileText,
        },
      ]
    : [];

  const selectedReport = reportOptions.find(
    (item) => item.value === reportType,
  );

  const tableHeaders: string[] = [];
  const reportRows: (string | number)[][] = [];

  if (reportData) {
    switch (reportType) {
      case "summary": {
        tableHeaders.push("Metric", "Value");

        const s = reportData.summary;

        reportRows.push(
          ["Total Revenue", formatCurrency(s.total_revenue)],
          ["Total Collected", formatCurrency(s.total_collected)],
          ["Outstanding Amount", formatCurrency(s.total_outstanding)],
          ["Total Invoices", formatNumber(s.total_invoices)],
          ["Inventory Value", formatCurrency(s.inventory_value)],
          ["Low Stock Items", formatNumber(s.low_stock_items)],
          ["Out of Stock Items", formatNumber(s.out_of_stock_items)],
          ["Payroll Cost", formatCurrency(s.payroll_cost)],
          ["Active Employees", formatNumber(s.active_employees)],
        );
        break;
      }

      case "revenue": {
        tableHeaders.push(
          "Month",
          "Revenue",
          "Collected",
          "Outstanding",
        );

        reportData.revenue_trend.forEach((item) => {
          reportRows.push([
            item.month,
            formatCurrency(item.revenue),
            formatCurrency(item.collected),
            formatCurrency(item.outstanding),
          ]);
        });
        break;
      }

      case "invoices": {
        tableHeaders.push("Invoice Status", "Number of Invoices");

        reportData.invoice_status.forEach((item) => {
          reportRows.push([
            item.status,
            formatNumber(item.count),
          ]);
        });
        break;
      }

      case "payroll": {
        tableHeaders.push(
          "Month",
          "Gross Payroll",
          "Net Payroll",
          "Allowances",
          "Deductions",
        );

        reportData.payroll_trend.forEach((item) => {
          reportRows.push([
            item.month,
            formatCurrency(item.gross_payroll),
            formatCurrency(item.net_payroll),
            formatCurrency(item.allowances),
            formatCurrency(item.deductions),
          ]);
        });
        break;
      }

      case "attendance": {
        tableHeaders.push("Attendance Category", "Count");

        const attendance = reportData.attendance;

        reportRows.push(
          ["Present", formatNumber(attendance.present)],
          ["Absent", formatNumber(attendance.absent)],
          ["Leave", formatNumber(attendance.leave)],
          ["Half Day", formatNumber(attendance.half_day)],
        );
        break;
      }

      case "inventory": {
        tableHeaders.push("Movement Metric", "Value");

        const inventory = reportData.inventory_movements;

        reportRows.push(
          ["Stock In", formatNumber(inventory.stock_in)],
          ["Stock Out", formatNumber(inventory.stock_out)],
          [
            "Total Movements",
            formatNumber(inventory.total_movements),
          ],
        );
        break;
      }
    }
  }

  const handleExportCsv = () => {
    if (!reportData || loading) {
      return;
    }

    const rows: (string | number)[][] = [
      ["Report", selectedReport?.label ?? "Business Report"],
      ["From Date", fromDate],
      ["To Date", toDate],
      [],
      tableHeaders,
      ...reportRows,
    ];

    const csvContent =
      "\uFEFF" +
      rows
        .map((row) =>
          row
            .map((value) => {
              const safeValue = String(value ?? "").replace(
                /"/g,
                '""',
              );

              return `"${safeValue}"`;
            })
            .join(","),
        )
        .join("\r\n");

    const blob = new Blob([csvContent], {
      type: "text/csv;charset=utf-8;",
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download =
      `enterprisehub-${reportType}-${fromDate}-to-${toDate}.csv`;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Reports
            </h1>

            <p className="mt-1 text-sm text-slate-400">
              Generate, review, and export business reports.
            </p>
          </div>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={loading || !reportData}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Download size={16} />
            Export CSV
          </button>
        </div>

        {/* Filters */}
        <section className="rounded-2xl border border-slate-700 bg-slate-800 p-5">
          <div className="mb-5 flex items-center gap-2">
            <CalendarDays
              size={18}
              className="text-indigo-400"
            />

            <h2 className="text-base font-semibold text-white">
              Report Filters
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div>
              <label
                htmlFor="reports-type"
                className="mb-1.5 block text-xs font-medium text-slate-400"
              >
                Report Type
              </label>

              <select
                id="reports-type"
                value={reportType}
                onChange={(event) =>
                  setReportType(event.target.value as ReportType)
                }
                className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
              >
                {reportOptions.map((option) => (
                  <option
                    key={option.value}
                    value={option.value}
                  >
                    {option.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="reports-from"
                className="mb-1.5 block text-xs font-medium text-slate-400"
              >
                From Date
              </label>

              <input
                id="reports-from"
                type="date"
                value={fromDate}
                max={toDate}
                onChange={(event) =>
                  setFromDate(event.target.value)
                }
                className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div>
              <label
                htmlFor="reports-to"
                className="mb-1.5 block text-xs font-medium text-slate-400"
              >
                To Date
              </label>

              <input
                id="reports-to"
                type="date"
                value={toDate}
                min={fromDate}
                onChange={(event) =>
                  setToDate(event.target.value)
                }
                className="w-full rounded-lg border border-slate-600 bg-slate-900 px-3 py-2.5 text-sm text-white outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex items-end">
              <button
                type="button"
                onClick={() => void fetchReportData()}
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-600 bg-slate-900 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:border-indigo-500 hover:text-indigo-300 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <RefreshCw
                  size={16}
                  className={loading ? "animate-spin" : ""}
                />

                {loading ? "Generating..." : "Refresh Report"}
              </button>
            </div>
          </div>

          <p className="mt-4 text-xs text-slate-500">
            Period: {formatDate(fromDate)} – {formatDate(toDate)}
          </p>
        </section>

        {/* Error */}
        {error && (
          <div className="flex flex-col gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-red-300">{error}</p>

            <button
              type="button"
              onClick={() => void fetchReportData()}
              disabled={loading}
              className="rounded-lg border border-red-500/30 px-3 py-2 text-sm font-medium text-red-300 hover:bg-red-500/10 disabled:opacity-50"
            >
              Retry
            </button>
          </div>
        )}

        {/* Summary Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {summaryCards.map((card) => {
            const Icon = card.icon;

            return (
              <div
                key={card.title}
                className="rounded-2xl border border-slate-700 bg-slate-800 p-5"
              >
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-sm text-slate-400">
                      {card.title}
                    </p>

                    <p className="mt-3 text-2xl font-bold text-white">
                      {loading ? "..." : card.value}
                    </p>
                  </div>

                  <div className="rounded-xl bg-slate-700 p-3">
                    <Icon
                      size={20}
                      className="text-indigo-300"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Report Table */}
        <section className="overflow-hidden rounded-2xl border border-slate-700 bg-slate-800">
          <div className="flex flex-col gap-2 border-b border-slate-700 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-white">
                {selectedReport?.label}
              </h2>

              <p className="mt-1 text-sm text-slate-400">
                Data for the selected reporting period.
              </p>
            </div>

            <span className="inline-flex w-fit items-center gap-2 rounded-full border border-slate-600 bg-slate-900 px-3 py-1.5 text-xs text-slate-300">
              <Users size={14} />
              {formatDate(fromDate)} – {formatDate(toDate)}
            </span>
          </div>

          {loading ? (
            <div className="flex h-48 items-center justify-center gap-3 text-sm text-slate-400">
              <RefreshCw size={18} className="animate-spin" />
              Generating report...
            </div>
          ) : error ? (
            <div className="flex h-40 items-center justify-center px-5 text-sm text-slate-400">
              Report data could not be loaded.
            </div>
          ) : reportRows.length === 0 ? (
            <div className="flex h-48 flex-col items-center justify-center px-5 text-center">
              <FileText
                size={30}
                className="text-slate-500"
              />

              <p className="mt-3 text-sm font-medium text-slate-300">
                No report rows available
              </p>

              <p className="mt-1 text-xs text-slate-500">
                Try another report type or date range.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-520px text-left text-sm">
                <thead className="bg-slate-900/70">
                  <tr>
                    {tableHeaders.map((header) => (
                      <th
                        key={header}
                        className="whitespace-nowrap px-5 py-3 font-medium text-slate-400"
                      >
                        {header}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-700">
                  {reportRows.map((row, rowIndex) => (
                    <tr
                      key={`${reportType}-${rowIndex}`}
                      className="transition hover:bg-slate-700/20"
                    >
                      {row.map((cell, cellIndex) => (
                        <td
                          key={`${rowIndex}-${cellIndex}`}
                          className={`px-5 py-4 ${
                            cellIndex === 0
                              ? "font-medium text-slate-200"
                              : "text-slate-300"
                          }`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!loading && !error && reportRows.length > 0 && (
            <div className="border-t border-slate-700 px-5 py-3 text-xs text-slate-500">
              Showing {reportRows.length} report rows.
            </div>
          )}
        </section>
      </div>
    </DashboardLayout>
  );
}
