
import {
  CircleDollarSign,
  FileText,
  ReceiptIndianRupee,
  Users,
  WalletCards,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import DashboardLayout from "../../components/layout/DashboardLayout";
import RevenueChart, {
  type RevenueDataPoint,
} from "../../components/common/RevenueChart";

const API_URL = "http://localhost:5000/api";

interface Invoice {
  id: number;
  invoice_number: string;
  invoice_date: string;
  total_amount: number;
  paid_amount: number;
  outstanding_amount: number;
  created_at: string;
}

interface Payment {
  id: number;
  invoice_id: number;
  payment_date: string;
  amount: number;
  created_at: string;
}

interface Employee {
  id: number;
  status: "Active" | "Inactive";
}

interface ActivityItem {
  id: string;
  title: string;
  description: string;
  occurredAt: string;
  color: string;
}

interface Stat {
  title: string;
  value: string;
  detail: string;
  icon: LucideIcon;
  tone: string;
}

interface StoredUser {
  name?: string;
  role?: string;
  department?: string | null;
}

interface PersonalPayroll {
  id: number;
  payroll_month: string;
  base_salary: number;
  allowances: number;
  deductions: number;
  net_salary: number;
  status: "Draft" | "Processed" | "Paid";
  payment_date: string | null;
}

interface PayrollEmployee {
  employee_code: string;
  first_name: string;
  last_name: string;
}

type BillingRange =
  | "1-day"
  | "7-days"
  | "28-days"
  | "3-months"
  | "6-months"
  | "12-months";

type PayrollTrendView = "date" | "month";

interface RevenueBucket extends RevenueDataPoint {
  key: string;
}

const getAuthHeaders = () => ({
  Authorization: `Bearer ${localStorage.getItem("token")}`,
});

const normalizeDepartment = (department?: string | null) =>
  (department || "")
    .trim()
    .toLowerCase()
    .replace(/\s+department$/, "");

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value) || 0);

const formatDate = (value: string) => {
  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "long",
        year: "numeric",
      });
};

const getRelativeTime = (value: string) => {
  const timestamp = new Date(value).getTime();

  if (Number.isNaN(timestamp)) {
    return "Recently";
  }

  const minutes = Math.max(
    0,
    Math.floor((Date.now() - timestamp) / 60_000),
  );

  if (minutes < 1) {
    return "Just now";
  }

  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  }

  const days = Math.floor(hours / 24);

  return `${days} day${days === 1 ? "" : "s"} ago`;
};

const getStoredUser = (): StoredUser => {
  try {
    const value = localStorage.getItem("user");
    return value ? (JSON.parse(value) as StoredUser) : {};
  } catch {
    return {};
  }
};

const fetchJson = async <T,>(path: string): Promise<T> => {
  const response = await fetch(`${API_URL}${path}`, {
    headers: getAuthHeaders(),
  });

  const data = await response.json();

  if (!response.ok || !data.success) {
    throw new Error(data.message || "Unable to load dashboard data.");
  }

  return data as T;
};

const makeDateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
    2,
    "0",
  )}-${String(date.getDate()).padStart(2, "0")}`;

const parseInvoiceDate = (value: string): Date | null => {
  if (!value) {
    return null;
  }

  // Keep PostgreSQL DATE values (YYYY-MM-DD) as calendar dates.
  // If the API returns a timestamp, convert it to the browser's local
  // calendar date so UTC serialization does not move an Indian date back a day.
  let year: number;
  let month: number;
  let day: number;

  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    [year, month, day] = value.split("-").map(Number);
  } else {
    const timestamp = new Date(value);

    if (Number.isNaN(timestamp.getTime())) {
      return null;
    }

    year = timestamp.getFullYear();
    month = timestamp.getMonth() + 1;
    day = timestamp.getDate();
  }

  const date = new Date(year, month - 1, day);

  if (
    date.getFullYear() !== year ||
    date.getMonth() !== month - 1 ||
    date.getDate() !== day
  ) {
    return null;
  }

  return date;
};

const parsePayrollPeriod = (value: string): Date | null => {
  if (!value) {
    return null;
  }

  // PostgreSQL DATE values can arrive as either YYYY-MM-DD or an ISO
  // timestamp. Appending another time suffix to an ISO value caused the
  // chart's "Invalid Date" label.
  const datePart = /^\d{4}-\d{2}-\d{2}/.exec(value)?.[0]
    || (/^\d{4}-\d{2}$/.test(value) ? `${value}-01` : "");

  if (datePart) {
    const [year, month, day] = datePart.split("-").map(Number);
    const date = new Date(year, month - 1, day);

    return date.getFullYear() === year &&
      date.getMonth() === month - 1 &&
      date.getDate() === day
      ? date
      : null;
  }

  const timestamp = new Date(value);
  return Number.isNaN(timestamp.getTime()) ? null : timestamp;
};

const formatPayrollPeriod = (value: string, view: PayrollTrendView) => {
  const period = parsePayrollPeriod(value);

  if (!period) {
    return "Period unavailable";
  }

  return period.toLocaleDateString("en-IN", view === "date"
    ? { day: "numeric", month: "short", year: "numeric" }
    : { month: "long", year: "numeric" });
};

const buildPayrollTrend = (
  records: PersonalPayroll[],
  view: PayrollTrendView,
): RevenueDataPoint[] => {
  const buckets = new Map<string, { date: Date; revenue: number }>();

  records.forEach((record) => {
    const period = parsePayrollPeriod(record.payroll_month);

    if (!period) {
      return;
    }

    const key = view === "date"
      ? makeDateKey(period)
      : `${period.getFullYear()}-${String(period.getMonth() + 1).padStart(2, "0")}`;
    const existing = buckets.get(key);

    buckets.set(key, {
      date: existing?.date || period,
      revenue: (existing?.revenue || 0) + (Number(record.net_salary) || 0),
    });
  });

  return [...buckets.values()]
    .sort((first, second) => first.date.getTime() - second.date.getTime())
    .map(({ date, revenue }) => ({
      month: formatPayrollPeriod(
        makeDateKey(date),
        view,
      ),
      revenue,
    }));
};

const buildRevenueData = (
  invoices: Invoice[],
  range: BillingRange,
): RevenueBucket[] => {
  const today = new Date();

  const dailyRanges: Partial<Record<BillingRange, number>> = {
    "1-day": 1,
    "7-days": 7,
    "28-days": 28,
  };

  // Daily ranges include today.
  const dayCount = dailyRanges[range];

  if (dayCount !== undefined) {
    const days: RevenueBucket[] = Array.from(
      { length: dayCount },
      (_, index) => {
        const date = new Date(
          today.getFullYear(),
          today.getMonth(),
          today.getDate() - (dayCount - 1 - index),
        );

        return {
          key: makeDateKey(date),
          month: date.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
          }),
          revenue: 0,
        };
      },
    );

    const dayByKey = new Map(
      days.map((day) => [day.key, day]),
    );

    invoices.forEach((invoice) => {
      const date = parseInvoiceDate(invoice.invoice_date);

      if (!date) {
        return;
      }

      const day = dayByKey.get(makeDateKey(date));

      if (day) {
        day.revenue += Number(invoice.total_amount) || 0;
      }
    });

    return days;
  }

  // Monthly ranges include the current month.
  const monthCount =
    range === "3-months"
      ? 3
      : range === "12-months"
        ? 12
        : 6;

  const monthStart = new Date(
    today.getFullYear(),
    today.getMonth() - monthCount + 1,
    1,
  );

  const months: RevenueBucket[] = Array.from(
    { length: monthCount },
    (_, index) => {
      const date = new Date(
        monthStart.getFullYear(),
        monthStart.getMonth() + index,
        1,
      );

      return {
        key: `${date.getFullYear()}-${date.getMonth()}`,
        month: date.toLocaleDateString("en-IN", {
          month: "short",
          year: monthCount === 12 ? "2-digit" : undefined,
        }),
        revenue: 0,
      };
    },
  );

  const monthByKey = new Map(
    months.map((month) => [month.key, month]),
  );

  invoices.forEach((invoice) => {
    const date = parseInvoiceDate(invoice.invoice_date);

    if (!date) {
      return;
    }

    const month = monthByKey.get(
      `${date.getFullYear()}-${date.getMonth()}`,
    );

    if (month) {
      month.revenue += Number(invoice.total_amount) || 0;
    }
  });

  return months;
};

export default function DashboardPage() {
  const user = getStoredUser();

  return user.role === "Admin" ? (
    <BusinessDashboard user={user} />
  ) : (
    <PersonalPayrollDashboard user={user} />
  );
}

const getGreeting = () => {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
};

function PersonalPayrollDashboard({ user }: { user: StoredUser }) {
  const [employee, setEmployee] = useState<PayrollEmployee | null>(null);
  const [payroll, setPayroll] = useState<PersonalPayroll[]>([]);
  const [trendView, setTrendView] = useState<PayrollTrendView>("month");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadPayroll = async () => {
    try {
      setLoading(true);
      setError("");
      const data = await fetchJson<{
        employee: PayrollEmployee;
        payroll: PersonalPayroll[];
      }>("/payroll/me");
      setEmployee(data.employee);
      setPayroll(data.payroll || []);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load your payroll information.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPayroll();
  }, []);

  const orderedPayroll = useMemo(
    () => [...payroll].sort((first, second) =>
      first.payroll_month.localeCompare(second.payroll_month),
    ),
    [payroll],
  );
  const latest = orderedPayroll.at(-1);
  const prior = orderedPayroll.at(-2);
  const monthDifference = latest && prior
    ? Number(latest.net_salary) - Number(prior.net_salary)
    : null;
  const trend = useMemo(
    () => buildPayrollTrend(orderedPayroll, trendView),
    [orderedPayroll, trendView],
  );
  const employeeName = `${employee?.first_name || ""} ${employee?.last_name || ""}`.trim();
  const greetingName = employeeName || user.name || "there";

  return (
    <DashboardLayout>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-slate-500">{formatDate(new Date().toISOString())}</p>
          <h1 className="mt-1 text-3xl font-bold">{getGreeting()}, {greetingName}</h1>
          <p className="mt-2 text-slate-400">Here is your personal payroll overview.</p>
        </div>
        <button type="button" onClick={() => void loadPayroll()} disabled={loading} className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50">
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && <div className="mb-6 flex items-center justify-between gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4"><p className="text-sm text-red-400">{error}</p><button type="button" onClick={() => void loadPayroll()} className="rounded-lg border border-red-500/30 px-4 py-2 text-sm text-red-300">Retry</button></div>}

      {loading ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-8 text-sm text-slate-500">Loading your payroll information...</div>
      ) : !latest ? (
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-8 text-sm text-slate-400">No payroll records are available for your account yet.</div>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
            <PayrollStat title="Latest Net Salary" value={formatCurrency(latest.net_salary)} detail={formatPayrollPeriod(latest.payroll_month, "month")} icon={WalletCards} tone="text-amber-400" />
            <PayrollStat title="Basic Salary" value={formatCurrency(latest.base_salary)} detail={`${employee?.employee_code || "Employee code unavailable"}`} icon={ReceiptIndianRupee} tone="text-blue-400" />
            <PayrollStat title="Allowances" value={formatCurrency(latest.allowances)} detail={`Deductions: ${formatCurrency(latest.deductions)}`} icon={CircleDollarSign} tone="text-emerald-400" />
            <PayrollStat title="Payment Status" value={latest.status} detail={latest.payment_date ? `Paid ${formatDate(latest.payment_date)}` : "Payment date not available"} icon={FileText} tone="text-violet-400" />
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-3">
            <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6 xl:col-span-2">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div>
                  <h2 className="font-semibold">{trendView === "date" ? "Date-wise payroll trend" : "Month-wise payroll trend"}</h2>
                  <p className="mt-1 text-sm text-slate-500">Your net salary grouped by {trendView === "date" ? "payroll date" : "payroll month"}.</p>
                </div>
                <select value={trendView} onChange={(event) => setTrendView(event.target.value as PayrollTrendView)} className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-300 outline-none focus:border-blue-500" aria-label="Payroll trend format">
                  <option value="date">Date-wise</option>
                  <option value="month">Month-wise</option>
                </select>
              </div>
              <div className="mt-8">{trend.length ? <RevenueChart data={trend} valueLabel="Net salary" /> : <p className="py-20 text-center text-sm text-slate-500">No valid payroll periods are available for this trend.</p>}</div>
            </div>
            <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6">
              <h2 className="font-semibold">Latest payroll</h2>
              <dl className="mt-5 space-y-4 text-sm">
                <PayrollDetail label="Employee" value={greetingName} />
                <PayrollDetail label="Period" value={formatPayrollPeriod(latest.payroll_month, "month")} />
                <PayrollDetail label="Month-on-month" value={monthDifference === null ? "No prior payroll record" : `${monthDifference >= 0 ? "+" : ""}${formatCurrency(monthDifference)}`} />
                <PayrollDetail label="Payment date" value={latest.payment_date ? formatDate(latest.payment_date) : "Not paid yet"} />
              </dl>
            </div>
          </div>
        </>
      )}
    </DashboardLayout>
  );
}

function PayrollStat({ title, value, detail, icon: Icon, tone }: Stat) {
  return <div className="rounded-2xl border border-slate-800 bg-slate-950 p-5"><div className="flex items-start justify-between"><div><p className="text-sm text-slate-500">{title}</p><h2 className="mt-2 text-2xl font-bold">{value}</h2></div><div className={`rounded-xl bg-slate-900 p-3 ${tone}`}><Icon size={21} /></div></div><p className="mt-5 text-sm text-slate-500">{detail}</p></div>;
}

function PayrollDetail({ label, value }: { label: string; value: string }) {
  return <div className="flex items-start justify-between gap-4"><dt className="text-slate-500">{label}</dt><dd className="text-right font-medium text-slate-200">{value}</dd></div>;
}

function BusinessDashboard({ user }: { user: StoredUser }) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [billingRange, setBillingRange] =
    useState<BillingRange>("6-months");

  const department = normalizeDepartment(user.department);

  // Preserve existing department-based Sales access.
  const canReadSales =
    user.role === "Admin" ||
    ((user.role === "Manager" || user.role === "Employee") &&
      department === "sales");

  const canReadEmployees =
    user.role === "Admin" || user.role === "Manager";

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError("");

      const salesRequest = canReadSales
        ? Promise.all([
            fetchJson<{ invoices: Invoice[] }>("/invoices"),
            fetchJson<{ payments: Payment[] }>("/payments"),
          ])
        : Promise.resolve([
            { invoices: [] as Invoice[] },
            { payments: [] as Payment[] },
          ] as [
            { invoices: Invoice[] },
            { payments: Payment[] },
          ]);

      const employeeRequest = canReadEmployees
        ? fetchJson<{ employees: Employee[] }>("/employees")
        : Promise.resolve({ employees: [] as Employee[] });

      const [salesData, employeeData] = await Promise.all([
        salesRequest,
        employeeRequest,
      ]);

      setInvoices(salesData[0].invoices || []);
      setPayments(salesData[1].payments || []);
      setEmployees(employeeData.employees || []);
    } catch (loadError) {
      console.error("Load dashboard error:", loadError);

      setError(
        loadError instanceof Error
          ? loadError.message
          : "Unable to load dashboard data.",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboard();
    // Load the dashboard when this page mounts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const revenueData = useMemo(
    () => buildRevenueData(invoices, billingRange),
    [invoices, billingRange],
  );

  const stats = useMemo<Stat[]>(() => {
    const totalBilled = invoices.reduce(
      (total, invoice) =>
        total + Number(invoice.total_amount || 0),
      0,
    );

    const totalPaid = invoices.reduce(
      (total, invoice) =>
        total + Number(invoice.paid_amount || 0),
      0,
    );

    const outstanding = invoices.reduce(
      (total, invoice) =>
        total + Number(invoice.outstanding_amount || 0),
      0,
    );

    const openInvoices = invoices.filter(
      (invoice) => Number(invoice.outstanding_amount) > 0,
    ).length;

    const activeEmployees = employees.filter(
      (employee) => employee.status === "Active",
    ).length;

    return [
      {
        title: "Total Billed",
        value: formatCurrency(totalBilled),
        detail: `${invoices.length} invoice${
          invoices.length === 1 ? "" : "s"
        }`,
        icon: FileText,
        tone: "text-blue-400",
      },
      {
        title: "Payments Received",
        value: formatCurrency(totalPaid),
        detail: `${payments.length} payment${
          payments.length === 1 ? "" : "s"
        } recorded`,
        icon: CircleDollarSign,
        tone: "text-emerald-400",
      },
      {
        title: "Outstanding Balance",
        value: formatCurrency(outstanding),
        detail: `${openInvoices} open invoice${
          openInvoices === 1 ? "" : "s"
        }`,
        icon: ReceiptIndianRupee,
        tone: "text-amber-400",
      },
      {
        title: "Active Employees",
        value: String(activeEmployees),
        detail: canReadEmployees
          ? `${employees.length} total employee${
              employees.length === 1 ? "" : "s"
            }`
          : "Not available for your role",
        icon: Users,
        tone: "text-violet-400",
      },
    ];
  }, [canReadEmployees, employees, invoices, payments]);

  const activities = useMemo<ActivityItem[]>(() => {
    const invoiceById = new Map(
      invoices.map((invoice) => [invoice.id, invoice]),
    );

    return [
      ...invoices.map((invoice) => ({
        id: `invoice-${invoice.id}`,
        title: "Invoice created",
        description: `${invoice.invoice_number} · ${formatCurrency(
          Number(invoice.total_amount),
        )}`,
        occurredAt: invoice.created_at || invoice.invoice_date,
        color: "bg-blue-500",
      })),
      ...payments.map((payment) => ({
        id: `payment-${payment.id}`,
        title: "Payment received",
        description: `${formatCurrency(Number(payment.amount))} for ${
          invoiceById.get(payment.invoice_id)?.invoice_number ||
          "an invoice"
        }`,
        occurredAt: payment.created_at || payment.payment_date,
        color: "bg-emerald-500",
      })),
    ]
      .sort(
        (first, second) =>
          new Date(second.occurredAt).getTime() -
          new Date(first.occurredAt).getTime(),
      )
      .slice(0, 5);
  }, [invoices, payments]);

  const isDailyRange =
    billingRange === "1-day" ||
    billingRange === "7-days" ||
    billingRange === "28-days";

  return (
    <DashboardLayout>
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-slate-500">
            {formatDate(new Date().toISOString())}
          </p>

          <h1 className="mt-1 text-3xl font-bold">
            {getGreeting()}, {user.name || "there"}
          </h1>

          <p className="mt-2 text-slate-400">
            Here is your current business overview.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadDashboard()}
          disabled={loading}
          className="rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading ? "Refreshing..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="mb-6 flex flex-col gap-3 rounded-xl border border-red-500/20 bg-red-500/10 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-red-400">{error}</p>

          <button
            type="button"
            onClick={() => void loadDashboard()}
            className="rounded-lg border border-red-500/30 px-4 py-2 text-sm font-medium text-red-300 transition hover:bg-red-500/10"
          >
            Retry
          </button>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => {
          const Icon = stat.icon;

          return (
            <div
              key={stat.title}
              className="rounded-2xl border border-slate-800 bg-slate-950 p-5 transition hover:-translate-y-1 hover:border-slate-700"
            >
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm text-slate-500">
                    {stat.title}
                  </p>

                  <h2 className="mt-2 text-2xl font-bold">
                    {loading ? "—" : stat.value}
                  </h2>
                </div>

                <div
                  className={`rounded-xl bg-slate-900 p-3 ${stat.tone}`}
                >
                  <Icon size={21} />
                </div>
              </div>

              <p className="mt-5 text-sm text-slate-500">
                {loading ? "Loading data..." : stat.detail}
              </p>
            </div>
          );
        })}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6 xl:col-span-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold">Billing Overview</h2>

              <p className="mt-1 text-sm text-slate-500">
                {isDailyRange
                  ? "Invoice totals by day"
                  : "Invoice totals by month"}
              </p>
            </div>

            <select
              value={billingRange}
              onChange={(event) =>
                setBillingRange(event.target.value as BillingRange)
              }
              className="rounded-lg border border-slate-800 bg-slate-900 px-3 py-2 text-sm text-slate-300 outline-none focus:border-blue-500"
              aria-label="Billing date range"
            >
              <option value="1-day">1 Day</option>
              <option value="7-days">Last 7 Days</option>
              <option value="28-days">Last 28 Days</option>
              <option value="3-months">Last 3 Months</option>
              <option value="6-months">Last 6 Months</option>
              <option value="12-months">Last 12 Months</option>
            </select>
          </div>

          <div className="mt-8">
            <RevenueChart data={revenueData} />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6">
          <h2 className="font-semibold">Recent Activity</h2>

          <div className="mt-5 space-y-5">
            {loading ? (
              <p className="text-sm text-slate-500">
                Loading activity...
              </p>
            ) : activities.length === 0 ? (
              <p className="text-sm text-slate-500">
                No recent sales activity is available.
              </p>
            ) : (
              activities.map((activity) => (
                <Activity
                  key={activity.id}
                  activity={activity}
                />
              ))
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

function Activity({ activity }: { activity: ActivityItem }) {
  return (
    <div className="flex gap-3">
      <div
        className={`mt-1 h-2.5 w-2.5 shrink-0 rounded-full ${activity.color}`}
      />

      <div>
        <p className="text-sm font-medium text-slate-200">
          {activity.title}
        </p>

        <p className="mt-1 text-xs text-slate-500">
          {activity.description}
        </p>

        <p className="mt-1 text-xs text-slate-600">
          {getRelativeTime(activity.occurredAt)}
        </p>
      </div>
    </div>
  );
}
