import { useEffect, useState, type FormEvent } from "react";
import axios from "axios";
import {
  Eye,
  Pencil,
  Plus,
  Trash2,
  WalletCards,
  X,
} from "lucide-react";
import DashboardLayout from "../../components/layout/DashboardLayout";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import API_BASE_URL from "../../config/api";

const API_URL = `${API_BASE_URL}/payroll`;

type PayrollStatus = "Draft" | "Processed" | "Paid";

interface PayrollRecord {
  id: number;
  employee_id: number;
  payroll_month: string;
  base_salary: string | number;
  working_days: number;
  present_days: number;
  absent_days: number;
  leave_days: number;
  half_days: number;
  attendance_deduction: string | number;
  allowances: string | number;
  deductions: string | number;
  gross_salary: string | number;
  net_salary: string | number;
  status: PayrollStatus;
  payment_date: string | null;
  notes: string | null;
  employee_code: string;
  first_name: string;
  last_name: string;
  department: string;
}

interface EmployeeOption {
  id: number;
  employee_code: string;
  first_name: string;
  last_name: string;
}

interface PayrollCalculation {
  employee_id: number;
  payroll_month: string;
  base_salary: string | number;
  working_days: number;
  present_days: number;
  absent_days: number;
  leave_days: number;
  half_days: number;
  attendance_deduction: string | number;
  allowances: string | number;
  deductions: string | number;
  gross_salary: string | number;
  net_salary: string | number;
}

interface PayrollSummary {
  total_payroll: string | number;
  draft_count: number;
  draft_amount: string | number;
  processed_count: number;
  processed_amount: string | number;
  paid_count: number;
  paid_amount: string | number;
}

/*
 * This is the actual summary shape returned by the current backend:
 *
 * {
 *   total_records: 1,
 *   total_payroll: "55000.00",
 *   draft: 0,
 *   processed: 0,
 *   paid: 1
 * }
 */
interface BackendPayrollSummary {
  total_records?: number;
  total_payroll?: string | number;
  draft?: number;
  processed?: number;
  paid?: number;

  // Keep these optional so the frontend also remains compatible
  // if the backend later returns detailed amounts.
  draft_count?: number;
  draft_amount?: string | number;
  processed_count?: number;
  processed_amount?: string | number;
  paid_count?: number;
  paid_amount?: string | number;
}

interface PayrollForm {
  employee_id: string;
  payroll_month: string;
  allowances: string;
  deductions: string;
  status: PayrollStatus;
  payment_date: string;
  notes: string;
}

const getCurrentMonth = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
  }).format(new Date());

const emptyForm = (): PayrollForm => ({
  employee_id: "",
  payroll_month: getCurrentMonth(),
  allowances: "0",
  deductions: "0",
  status: "Draft",
  payment_date: "",
  notes: "",
});

const emptySummary: PayrollSummary = {
  total_payroll: 0,
  draft_count: 0,
  draft_amount: 0,
  processed_count: 0,
  processed_amount: 0,
  paid_count: 0,
  paid_amount: 0,
};

const getErrorMessage = (error: unknown) => {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message || "Unable to complete the request";
  }

  return "Something went wrong. Please try again.";
};

const formatCurrency = (value: string | number) => {
  const amount = Number(value);

  if (!Number.isFinite(amount)) {
    return "₹0.00";
  }

  return `₹${amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

const formatMonth = (value: string) => {
  // Payroll periods are calendar months, never instants. Build the date from
  // numeric parts so a database timestamp or browser timezone cannot display
  // the preceding month.
  const match = /^(\d{4})-(\d{2})/.exec(value);

  if (!match) {
    return value;
  }

  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleDateString("en-IN", {
    month: "long",
    year: "numeric",
  });
};

const toForm = (record: PayrollRecord): PayrollForm => ({
  employee_id: String(record.employee_id),
  payroll_month: record.payroll_month.slice(0, 7),
  allowances: String(record.allowances),
  deductions: String(record.deductions),
  status: record.status,
  payment_date: record.payment_date?.slice(0, 10) || "",
  notes: record.notes || "",
});

const buildEmployeeSummary = (records: PayrollRecord[]): PayrollSummary => {
  const draftRecords = records.filter((record) => record.status === "Draft");
  const processedRecords = records.filter(
    (record) => record.status === "Processed",
  );
  const paidRecords = records.filter((record) => record.status === "Paid");

  const sumNetSalary = (items: PayrollRecord[]) =>
    items.reduce((total, record) => total + Number(record.net_salary || 0), 0);

  return {
    total_payroll: sumNetSalary(records),
    draft_count: draftRecords.length,
    draft_amount: sumNetSalary(draftRecords),
    processed_count: processedRecords.length,
    processed_amount: sumNetSalary(processedRecords),
    paid_count: paidRecords.length,
    paid_amount: sumNetSalary(paidRecords),
  };
};

const normalizeManagementSummary = (
  rawSummary: BackendPayrollSummary,
  records: PayrollRecord[],
): PayrollSummary => {
  /*
   * Current backend returns counts only:
   * draft / processed / paid.
   *
   * The amount for each status is calculated from the payroll
   * records currently loaded on the page.
   */
  const draftRecords = records.filter((record) => record.status === "Draft");
  const processedRecords = records.filter(
    (record) => record.status === "Processed",
  );
  const paidRecords = records.filter((record) => record.status === "Paid");

  const sumNetSalary = (items: PayrollRecord[]) =>
    items.reduce((total, record) => total + Number(record.net_salary || 0), 0);

  return {
    total_payroll: rawSummary.total_payroll ?? sumNetSalary(records),

    draft_count:
      rawSummary.draft_count ?? rawSummary.draft ?? draftRecords.length,

    draft_amount: rawSummary.draft_amount ?? sumNetSalary(draftRecords),

    processed_count:
      rawSummary.processed_count ??
      rawSummary.processed ??
      processedRecords.length,

    processed_amount:
      rawSummary.processed_amount ?? sumNetSalary(processedRecords),

    paid_count: rawSummary.paid_count ?? rawSummary.paid ?? paidRecords.length,

    paid_amount: rawSummary.paid_amount ?? sumNetSalary(paidRecords),
  };
};

export default function PayrollPage() {
  const [payroll, setPayroll] = useState<PayrollRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [summary, setSummary] = useState<PayrollSummary>(emptySummary);

  const [monthFilter, setMonthFilter] = useState("");
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const [form, setForm] = useState<PayrollForm>(emptyForm());
  const [calculation, setCalculation] = useState<PayrollCalculation | null>(
    null,
  );

  const [editingRecord, setEditingRecord] = useState<PayrollRecord | null>(
    null,
  );
  const [detailsRecord, setDetailsRecord] = useState<PayrollRecord | null>(
    null,
  );
  const [recordToDelete, setRecordToDelete] = useState<PayrollRecord | null>(
    null,
  );

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const storedUser = localStorage.getItem("user");

  const currentUser = (() => {
    try {
      return storedUser ? JSON.parse(storedUser) : null;
    } catch {
      return null;
    }
  })();

  const role = typeof currentUser?.role === "string" ? currentUser.role : "";

  const department =
    typeof currentUser?.department === "string"
      ? currentUser.department
          .trim()
          .toLowerCase()
          .replace(/\s+department$/, "")
      : "";

    const isAdmin = role === "Admin";
  const isManager = role === "Manager";
  const isEmployee = role === "Employee";

  const isFinanceDepartmentUser =
    (isManager || isEmployee) && department === "finance";

  const isManagementUser = isAdmin || isFinanceDepartmentUser;
  const isSelfServiceEmployee = isEmployee && !isFinanceDepartmentUser;

  // Admin and Finance department Managers/Employees can manage payroll.
  const canManagePayroll = isManagementUser;

  const authConfig = () => {
    const token = localStorage.getItem("token") || "";

    return {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    };
  };

  const loadPayroll = async () => {
    setIsLoading(true);
    setError("");

    try {
      if (isSelfServiceEmployee) {
        const response = await axios.get(`${API_URL}/me`, authConfig());

        const records = (response.data.payroll || []) as PayrollRecord[];

        setPayroll(records);
        setSummary(buildEmployeeSummary(records));
      } else if (isManagementUser) {
        const params = new URLSearchParams();

        if (monthFilter) {
          params.set("payroll_month", monthFilter);
        }

        if (employeeFilter) {
          params.set("employee_id", employeeFilter);
        }

        if (statusFilter) {
          params.set("status", statusFilter);
        }

        const query = params.toString();
        const suffix = query ? `?${query}` : "";

        const [payrollResponse, summaryResponse, employeeResponse] =
          await Promise.all([
            axios.get(`${API_URL}${suffix}`, authConfig()),
            axios.get(`${API_URL}/summary${suffix}`, authConfig()),
            axios.get(`${API_URL}/employees`, authConfig()),
          ]);

        const records = (payrollResponse.data.payroll || []) as PayrollRecord[];
        const rawSummary = (summaryResponse.data.summary ||
          {}) as BackendPayrollSummary;

        setPayroll(records);
        setSummary(normalizeManagementSummary(rawSummary, records));
        setEmployees(
          (employeeResponse.data.employees || []) as EmployeeOption[],
        );
      }
    } catch (requestError) {
      setPayroll([]);
      setSummary(emptySummary);
      setError(getErrorMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadPayroll();
  }, [monthFilter, employeeFilter, statusFilter, role]);

  useEffect(() => {
    const loadCalculation = async () => {
      if (
        !isFormOpen ||
        editingRecord ||
        !form.employee_id ||
        !form.payroll_month
      ) {
        return;
      }

      try {
        setError("");

        const params = new URLSearchParams({
          employee_id: form.employee_id,
          payroll_month: form.payroll_month,
          allowances: form.allowances || "0",
          deductions: form.deductions || "0",
        });

        const response = await axios.get(
          `${API_URL}/calculate?${params.toString()}`,
          authConfig(),
        );

        setCalculation(response.data.calculation as PayrollCalculation);
      } catch (requestError) {
        setCalculation(null);
        setError(getErrorMessage(requestError));
      }
    };

    void loadCalculation();
  }, [
    isFormOpen,
    editingRecord,
    form.employee_id,
    form.payroll_month,
    form.allowances,
    form.deductions,
  ]);

  const openCreateForm = () => {
    setEditingRecord(null);
    setCalculation(null);
    setForm(emptyForm());
    setError("");
    setSuccess("");
    setIsFormOpen(true);
  };

  const openEditForm = (record: PayrollRecord) => {
    if (!canEdit()) {
      return;
    }

    setEditingRecord(record);
    setCalculation(record);
    setForm(toForm(record));
    setError("");
    setSuccess("");
    setIsFormOpen(true);
  };

  const openDetails = async (id: number) => {
    setError("");

    try {
      const response = await axios.get(`${API_URL}/${id}`, authConfig());

      setDetailsRecord(response.data.payroll as PayrollRecord);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  };

  const updateForm = (field: keyof PayrollForm, value: string) => {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!form.employee_id || !form.payroll_month) {
      setError("Employee and payroll month are required.");
      return;
    }

    setIsSubmitting(true);
    setError("");
    setSuccess("");

    const payload = {
      employee_id: Number(form.employee_id),
      payroll_month: form.payroll_month,
      allowances: Number(form.allowances || 0),
      deductions: Number(form.deductions || 0),
      status: form.status,
      payment_date: form.payment_date || null,
      notes: form.notes.trim(),
    };

    try {
      if (editingRecord) {
        await axios.put(
          `${API_URL}/${editingRecord.id}`,
          payload,
          authConfig(),
        );

        setSuccess("Payroll updated successfully.");
      } else {
        await axios.post(API_URL, payload, authConfig());

        setSuccess("Payroll generated successfully.");
      }

      setIsFormOpen(false);
      setEditingRecord(null);
      setCalculation(null);

      await loadPayroll();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!recordToDelete) {
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      await axios.delete(`${API_URL}/${recordToDelete.id}`, authConfig());

      setRecordToDelete(null);
      setSuccess("Draft payroll deleted successfully.");

      await loadPayroll();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsSubmitting(false);
    }
  };

  const canEdit = () => canManagePayroll;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-blue-400">
              Compensation operations
            </p>

            <h1 className="mt-1 text-3xl font-bold">
              {isSelfServiceEmployee ? "My Payroll" : "Payroll Management"}
            </h1>

            <p className="mt-2 text-slate-400">
              {isEmployee
                ? "View your payroll history, payment status, and salary details."
                : "Generate transparent payroll snapshots using employee salary and attendance data."}
            </p>
          </div>

          {canManagePayroll && (
            <Button
              className="flex items-center justify-center gap-2"
              onClick={openCreateForm}
            >
              <Plus size={18} />
              Generate Payroll
            </Button>
          )}
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/50 bg-red-500/10 px-4 py-3 text-sm text-red-200">
            {error}
          </div>
        )}

        {success && (
          <div className="rounded-xl border border-emerald-500/50 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-200">
            {success}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            label="Total Payroll"
            value={formatCurrency(summary.total_payroll)}
          />

          <SummaryCard
            label="Draft"
            value={`${summary.draft_count} · ${formatCurrency(
              summary.draft_amount,
            )}`}
          />

          <SummaryCard
            label="Processed"
            value={`${summary.processed_count} · ${formatCurrency(
              summary.processed_amount,
            )}`}
          />

          <SummaryCard
            label="Paid"
            value={`${summary.paid_count} · ${formatCurrency(
              summary.paid_amount,
            )}`}
          />
        </div>

        {isManagementUser && (
          <Card>
            <div className="grid gap-4 md:grid-cols-3">
              <Input
                label="Payroll Month"
                type="month"
                value={monthFilter}
                onChange={(event) => setMonthFilter(event.target.value)}
              />

              <div className="space-y-2">
                <label className="block text-sm text-slate-300">Employee</label>

                <select
                  className="w-full rounded-xl border border-slate-600 bg-slate-700 px-4 py-3 text-white outline-none focus:border-blue-500"
                  value={employeeFilter}
                  onChange={(event) => setEmployeeFilter(event.target.value)}
                >
                  <option value="">All employees</option>

                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>
                      {employee.employee_code} — {employee.first_name}{" "}
                      {employee.last_name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label className="block text-sm text-slate-300">Status</label>

                <select
                  className="w-full rounded-xl border border-slate-600 bg-slate-700 px-4 py-3 text-white outline-none focus:border-blue-500"
                  value={statusFilter}
                  onChange={(event) => setStatusFilter(event.target.value)}
                >
                  <option value="">All statuses</option>
                  <PayrollStatusOptions />
                </select>
              </div>
            </div>
          </Card>
        )}

        <Card>
          {isLoading ? (
            <div className="py-16 text-center text-slate-400">
              Loading payroll…
            </div>
          ) : payroll.length === 0 ? (
            <div className="py-16 text-center">
              <WalletCards className="mx-auto mb-4 text-slate-500" size={40} />

              <p className="text-lg font-semibold">No payroll records found</p>

              <p className="mt-2 text-slate-400">
                {canManagePayroll
                  ? "Generate payroll for an employee to get started."
                  : "Your payroll records will appear here when available."}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-287.5 text-left text-sm">
                <thead className="border-b border-slate-700 text-slate-400">
                  <tr>
                    {!isSelfServiceEmployee && (
                      <th className="px-3 py-3 font-medium">Employee</th>
                    )}

                    <th className="px-3 py-3 font-medium">Payroll Month</th>

                    <th className="px-3 py-3 font-medium">Base Salary</th>

                    {!isSelfServiceEmployee && (
                      <th className="px-3 py-3 font-medium">
                        Attendance Deduction
                      </th>
                    )}

                    <th className="px-3 py-3 font-medium">Allowances</th>

                    <th className="px-3 py-3 font-medium">Deductions</th>

                    {!isSelfServiceEmployee && (
                      <th className="px-3 py-3 font-medium">Gross Salary</th>
                    )}

                    <th className="px-3 py-3 font-medium">Net Salary</th>

                    <th className="px-3 py-3 font-medium">Status</th>

                    {!isSelfServiceEmployee && (
                      <th className="px-3 py-3 text-right font-medium">
                        Actions
                      </th>
                    )}
                  </tr>
                </thead>

                <tbody>
                  {payroll.map((record) => (
                    <tr
                      key={record.id}
                      className="border-b border-slate-700/70 text-slate-200 last:border-0"
                    >
                      {!isSelfServiceEmployee && (
                        <td className="px-3 py-4">
                          <p className="font-semibold text-white">
                            {record.first_name} {record.last_name}
                          </p>

                          <p className="mt-1 text-xs text-slate-400">
                            {record.employee_code} · {record.department}
                          </p>
                        </td>
                      )}

                      <td className="px-3 py-4">
                        {formatMonth(record.payroll_month)}
                      </td>

                      <td className="px-3 py-4">
                        {formatCurrency(record.base_salary)}
                      </td>

                      {!isSelfServiceEmployee && (
                        <td className="px-3 py-4 text-red-300">
                          {formatCurrency(record.attendance_deduction)}
                        </td>
                      )}

                      <td className="px-3 py-4">
                        {formatCurrency(record.allowances)}
                      </td>

                      <td className="px-3 py-4">
                        {formatCurrency(record.deductions)}
                      </td>

                      {!isSelfServiceEmployee && (
                        <td className="px-3 py-4">
                          {formatCurrency(record.gross_salary)}
                        </td>
                      )}

                      <td className="px-3 py-4 font-semibold text-white">
                        {formatCurrency(record.net_salary)}
                      </td>

                      <td className="px-3 py-4">
                        <StatusBadge status={record.status} />
                      </td>

                      {!isSelfServiceEmployee && (
                        <td className="px-3 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              aria-label={`View payroll for ${record.first_name}`}
                              className="rounded-lg p-2 text-slate-300 transition hover:bg-slate-700 hover:text-white"
                              onClick={() => void openDetails(record.id)}
                            >
                              <Eye size={17} />
                            </button>

                            {canEdit() && (
                              <button
                                type="button"
                                aria-label={`Edit payroll for ${record.first_name}`}
                                className="rounded-lg p-2 text-blue-300 transition hover:bg-blue-500/15 hover:text-blue-200"
                                onClick={() => openEditForm(record)}
                              >
                                <Pencil size={17} />
                              </button>
                            )}

                            {isAdmin && record.status === "Draft" && (
                              <button
                                type="button"
                                aria-label={`Delete payroll for ${record.first_name}`}
                                className="rounded-lg p-2 text-red-300 transition hover:bg-red-500/15 hover:text-red-200"
                                onClick={() => setRecordToDelete(record)}
                              >
                                <Trash2 size={17} />
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {isFormOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 p-4">
          <div className="mx-auto my-8 max-w-5xl rounded-2xl bg-slate-800 p-6 shadow-2xl">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold">
                  {editingRecord ? `Edit ${editingRecord.status} Payroll` : "Generate Payroll"}
                </h2>

                <p className="mt-1 text-sm text-slate-400">
                  Salary and attendance values are calculated by the server and
                  stored as a payroll snapshot.
                </p>
              </div>

              <button
                type="button"
                aria-label="Close form"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-700 hover:text-white"
                onClick={() => setIsFormOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form className="space-y-6" onSubmit={handleSubmit}>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="block text-sm text-slate-300">
                    Employee
                  </label>

                  <select
                    required
                    disabled={Boolean(editingRecord)}
                    className="w-full rounded-xl border border-slate-600 bg-slate-700 px-4 py-3 text-white outline-none disabled:cursor-not-allowed disabled:opacity-60"
                    value={form.employee_id}
                    onChange={(event) =>
                      updateForm("employee_id", event.target.value)
                    }
                  >
                    <option value="">Select employee</option>

                    {employees.map((employee) => (
                      <option key={employee.id} value={employee.id}>
                        {employee.employee_code} — {employee.first_name}{" "}
                        {employee.last_name}
                      </option>
                    ))}
                  </select>
                </div>

                <Input
                  label="Payroll Month"
                  type="month"
                  required
                  disabled={Boolean(editingRecord)}
                  value={form.payroll_month}
                  onChange={(event) =>
                    updateForm("payroll_month", event.target.value)
                  }
                />

                <Input
                  label="Allowances / Bonus"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.allowances}
                  onChange={(event) =>
                    updateForm("allowances", event.target.value)
                  }
                />

                <Input
                  label="Manual Deductions"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.deductions}
                  onChange={(event) =>
                    updateForm("deductions", event.target.value)
                  }
                />

                <div className="space-y-2">
                  <label className="block text-sm text-slate-300">Status</label>

                  <select
                    className="w-full rounded-xl border border-slate-600 bg-slate-700 px-4 py-3 text-white outline-none focus:border-blue-500"
                    value={form.status}
                    onChange={(event) =>
                      updateForm("status", event.target.value)
                    }
                  >
                    <PayrollStatusOptions />
                  </select>
                </div>

                {form.status === "Paid" && (
                  <Input
                    label="Payment Date"
                    type="date"
                    required
                    value={form.payment_date}
                    onChange={(event) =>
                      updateForm("payment_date", event.target.value)
                    }
                  />
                )}

                <div className="space-y-2 md:col-span-2">
                  <label className="block text-sm text-slate-300">Notes</label>

                  <textarea
                    className="min-h-24 w-full rounded-xl border border-slate-600 bg-slate-700 px-4 py-3 text-white outline-none focus:border-blue-500"
                    value={form.notes}
                    onChange={(event) =>
                      updateForm("notes", event.target.value)
                    }
                  />
                </div>
              </div>

              {calculation && <CalculationPanel calculation={calculation} />}

              <div className="flex justify-end gap-3">
                <Button
                  type="button"
                  className="bg-slate-600 hover:bg-slate-500"
                  onClick={() => setIsFormOpen(false)}
                >
                  Cancel
                </Button>

                <Button
                  type="submit"
                  disabled={isSubmitting || (!editingRecord && !calculation)}
                >
                  {isSubmitting
                    ? "Saving…"
                    : editingRecord
                      ? "Save / Process Payroll"
                      : "Generate Payroll"}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailsRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-slate-800 p-6 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-sm font-medium text-blue-400">
                  {detailsRecord.employee_code} ·{" "}
                  {formatMonth(detailsRecord.payroll_month)}
                </p>

                <h2 className="mt-1 text-2xl font-bold">
                  {detailsRecord.first_name} {detailsRecord.last_name}
                </h2>
              </div>

              <button
                type="button"
                aria-label="Close payroll details"
                className="rounded-lg p-2 text-slate-400 hover:bg-slate-700 hover:text-white"
                onClick={() => setDetailsRecord(null)}
              >
                <X size={20} />
              </button>
            </div>

            <CalculationPanel calculation={detailsRecord} />

            <div className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
              <Detail label="Status" value={detailsRecord.status} />

              <Detail
                label="Payment Date"
                value={
                  detailsRecord.payment_date
                    ? detailsRecord.payment_date.slice(0, 10)
                    : "Not paid"
                }
              />

              <Detail label="Notes" value={detailsRecord.notes || "—"} />
            </div>
          </div>
        </div>
      )}

      {recordToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-800 p-6 shadow-2xl">
            <h2 className="text-xl font-bold">Delete draft payroll?</h2>

            <p className="mt-3 text-slate-300">
              This permanently removes the Draft payroll for{" "}
              {recordToDelete.first_name} {recordToDelete.last_name} for{" "}
              {formatMonth(recordToDelete.payroll_month)}.
            </p>

            <div className="mt-6 flex justify-end gap-3">
              <Button
                type="button"
                className="bg-slate-600 hover:bg-slate-500"
                onClick={() => setRecordToDelete(null)}
              >
                Cancel
              </Button>

              <Button
                type="button"
                className="bg-red-600 hover:bg-red-700"
                disabled={isSubmitting}
                onClick={() => void handleDelete()}
              >
                {isSubmitting ? "Deleting…" : "Delete"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}

function PayrollStatusOptions() {
  return (
    <>
      <option value="Draft">Draft</option>
      <option value="Processed">Processed</option>
      <option value="Paid">Paid</option>
    </>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-800/90 bg-slate-900/80 p-5 shadow-lg transition-all duration-200 hover:-translate-y-1 hover:border-slate-700">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
          <p className="mt-2 text-xl sm:text-2xl font-extrabold tracking-tight text-white">{value}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 border border-slate-800 text-slate-400">
          <WalletCards size={18} />
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: PayrollStatus }) {
  const styles: Record<PayrollStatus, { bg: string; dot: string }> = {
    Draft: { bg: "bg-amber-500/10 text-amber-400 border-amber-500/20", dot: "bg-amber-400" },
    Processed: { bg: "bg-blue-500/10 text-blue-400 border-blue-500/20", dot: "bg-blue-400" },
    Paid: { bg: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20", dot: "bg-emerald-400" },
  };
  const current = styles[status] || styles.Draft;

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${current.bg}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${current.dot}`} />
      <span>{status}</span>
    </span>
  );
}

function CalculationPanel({
  calculation,
}: {
  calculation: PayrollCalculation;
}) {
  return (
    <div className="rounded-xl border border-slate-700 bg-slate-900/60 p-5">
      <h3 className="font-semibold text-white">
        Server-calculated payroll snapshot
      </h3>

      <div className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <Detail
          label="Base Salary"
          value={formatCurrency(calculation.base_salary)}
        />

        <Detail label="Working Days" value={String(calculation.working_days)} />

        <Detail
          label="Present / Leave"
          value={`${calculation.present_days} / ${calculation.leave_days}`}
        />

        <Detail
          label="Absent / Half Day"
          value={`${calculation.absent_days} / ${calculation.half_days}`}
        />

        <Detail
          label="Attendance Deduction"
          value={formatCurrency(calculation.attendance_deduction)}
        />

        <Detail
          label="Gross Salary"
          value={formatCurrency(calculation.gross_salary)}
        />

        <Detail
          label="Net Salary"
          value={formatCurrency(calculation.net_salary)}
        />
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-slate-400">{label}</p>
      <p className="mt-1 font-medium text-white">{value}</p>
    </div>
  );
}
