import { useEffect, useRef, useState, type FormEvent } from "react";
import axios from "axios";
import {
  CalendarCheck,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Trash2,
  Users,
  X,
} from "lucide-react";
import DashboardLayout from "../../components/layout/DashboardLayout";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import API_BASE_URL from "../../config/api";

const API_URL = `${API_BASE_URL}/attendance`;
const EMPLOYEE_API_URL = `${API_BASE_URL}/employees`;

type AttendanceStatus = "Present" | "Absent" | "Leave" | "Half Day";
type CheckOutStatus = "Present" | "Half Day";

interface AttendanceRecord {
  id: number;
  employee_id: number;
  attendance_date: string;
  check_in_at: string | null;
  check_out_at: string | null;
  status: AttendanceStatus;
  notes: string | null;
  employee_code: string;
  first_name: string;
  last_name: string;
  department: string;
  position: string;
}

interface EmployeeOption {
  id: number;
  employee_code: string;
  first_name: string;
  last_name: string;
  status: "Active" | "Inactive";
}

interface Summary {
  present: number;
  absent: number;
  leave: number;
  halfDay: number;
  notMarked: number;
}

interface AttendanceForm {
  employee_id: string;
  attendance_date: string;
  check_in_at: string;
  check_out_at: string;
  status: AttendanceStatus;
  notes: string;
}

const getToday = () => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const getPart = (type: string) =>
    parts.find((part) => part.type === type)?.value || "";

  return `${getPart("year")}-${getPart("month")}-${getPart("day")}`;
};

const emptyForm = (date: string): AttendanceForm => ({
  employee_id: "",
  attendance_date: date,
  check_in_at: "",
  check_out_at: "",
  status: "Present",
  notes: "",
});

const emptySummary: Summary = {
  present: 0,
  absent: 0,
  leave: 0,
  halfDay: 0,
  notMarked: 0,
};

const getErrorMessage = (error: unknown) => {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message || "Unable to complete the request";
  }

  return "Something went wrong. Please try again.";
};

const formatDate = (value: string) =>
  new Date(`${value.slice(0, 10)}T00:00:00`).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

const formatTime = (value: string | null) =>
  value
    ? new Date(value).toLocaleTimeString("en-IN", {
        timeZone: "Asia/Kolkata",
        hour: "2-digit",
        minute: "2-digit",
      })
    : "—";

const toDateTimeLocal = (value: string | null) => {
  if (!value) {
    return "";
  }

  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(value));
  const getPart = (type: string) =>
    parts.find((part) => part.type === type)?.value || "";

  return `${getPart("year")}-${getPart("month")}-${getPart("day")}T${getPart("hour")}:${getPart("minute")}`;
};

const toBusinessDateTimeIso = (value: string) =>
  new Date(`${value}:00+05:30`).toISOString();

const toForm = (record: AttendanceRecord): AttendanceForm => ({
  employee_id: String(record.employee_id),
  attendance_date: record.attendance_date.slice(0, 10),
  check_in_at: toDateTimeLocal(record.check_in_at),
  check_out_at: toDateTimeLocal(record.check_out_at),
  status: record.status,
  notes: record.notes || "",
});

export default function AttendancePage() {
  const [selectedDate, setSelectedDate] = useState(getToday());
  const [employeeFilter, setEmployeeFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [employees, setEmployees] = useState<EmployeeOption[]>([]);
  const [summary, setSummary] = useState<Summary>(emptySummary);
  const [form, setForm] = useState<AttendanceForm>(emptyForm(getToday()));
  const [editingRecord, setEditingRecord] = useState<AttendanceRecord | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<AttendanceRecord | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [checkOutStatus, setCheckOutStatus] = useState<CheckOutStatus>("Present");
  const attendanceRequestId = useRef(0);

  const storedUser = localStorage.getItem("user");
  const role = (() => {
    try {
      return storedUser ? JSON.parse(storedUser).role as string : "";
    } catch {
      return "";
    }
  })();
  const isAdmin = role === "Admin";
  const isManagementUser = isAdmin;

  const authConfig = () => ({
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
    },
  });

  const loadAttendance = async () => {
    const requestId = ++attendanceRequestId.current;
    setIsLoading(true);
    setError("");

    try {
      if (isManagementUser) {
        const params = new URLSearchParams({ date: selectedDate });

        if (employeeFilter) {
          params.set("employee_id", employeeFilter);
        }

        if (statusFilter) {
          params.set("status", statusFilter);
        }

        const summaryParams = new URLSearchParams({ date: selectedDate });

        if (employeeFilter) {
          summaryParams.set("employee_id", employeeFilter);
        }

        const [attendanceResponse, summaryResponse, employeeResponse] = await Promise.all([
          axios.get(`${API_URL}?${params.toString()}`, authConfig()),
          axios.get(`${API_URL}/summary?${summaryParams.toString()}`, authConfig()),
          axios.get(EMPLOYEE_API_URL, authConfig()),
        ]);

        if (requestId === attendanceRequestId.current) {
          setAttendance(attendanceResponse.data.attendance);
          setSummary(summaryResponse.data.summary);
          setEmployees(
            employeeResponse.data.employees.filter(
              (employee: EmployeeOption) => employee.status === "Active"
            )
          );
        }
      } else {
        const response = await axios.get(`${API_URL}/me?date=${selectedDate}`, authConfig());
        const records = response.data.attendance as AttendanceRecord[];
        const record = records[0];

        if (requestId === attendanceRequestId.current) {
          setAttendance(records);
          setSummary({
            present: record?.status === "Present" ? 1 : 0,
            absent: record?.status === "Absent" ? 1 : 0,
            leave: record?.status === "Leave" ? 1 : 0,
            halfDay: record?.status === "Half Day" ? 1 : 0,
            notMarked: record ? 0 : 1,
          });
        }
      }
    } catch (requestError) {
      if (requestId === attendanceRequestId.current) {
        setAttendance([]);
        setSummary(emptySummary);
        setError(getErrorMessage(requestError));
      }
    } finally {
      if (requestId === attendanceRequestId.current) {
        setIsLoading(false);
      }
    }
  };

  useEffect(() => {
    void loadAttendance();
  }, [selectedDate, employeeFilter, statusFilter]);

  const openCreateForm = () => {
    setEditingRecord(null);
    setForm(emptyForm(selectedDate));
    setError("");
    setIsFormOpen(true);
  };

  const openEditForm = (record: AttendanceRecord) => {
    setEditingRecord(record);
    setForm(toForm(record));
    setError("");
    setIsFormOpen(true);
  };

  const updateForm = (field: keyof AttendanceForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setError("");

    const payload = {
      employee_id: Number(form.employee_id),
      attendance_date: form.attendance_date,
      check_in_at: form.check_in_at ? toBusinessDateTimeIso(form.check_in_at) : null,
      check_out_at: form.check_out_at ? toBusinessDateTimeIso(form.check_out_at) : null,
      status: form.status,
      notes: form.notes,
    };

    try {
      if (editingRecord) {
        await axios.put(`${API_URL}/${editingRecord.id}`, payload, authConfig());
      } else {
        await axios.post(API_URL, payload, authConfig());
      }

      setIsFormOpen(false);
      setEditingRecord(null);
      await loadAttendance();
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
      await loadAttendance();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelfService = async (endpoint: "check-in" | "check-out") => {
    setIsSubmitting(true);
    setError("");

    try {
      await axios.post(
        `${API_URL}/${endpoint}`,
        endpoint === "check-out" ? { status: checkOutStatus } : {},
        authConfig(),
      );
      await loadAttendance();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsSubmitting(false);
    }
  };

  const todayRecord = attendance.find(
    (record) => record.attendance_date.slice(0, 10) === selectedDate
  );
  const isTodaySelected = selectedDate === getToday();

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-blue-400">Workforce operations</p>
            <h1 className="mt-1 text-3xl font-bold">Attendance</h1>
            <p className="mt-2 text-slate-400">Monitor employee attendance, working hours, leaves, and attendance trends.</p>
          </div>
          {isManagementUser && <Button className="flex items-center justify-center gap-2" onClick={openCreateForm}><Plus size={18} /> Add Attendance</Button>}
        </div>

        {error && <div className="rounded-xl border border-red-500/50 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <SummaryCard label="Present" value={summary.present} color="text-emerald-300" />
          <SummaryCard label="Absent" value={summary.absent} color="text-red-300" />
          <SummaryCard label="Leave" value={summary.leave} color="text-amber-300" />
          <SummaryCard label="Half Day" value={summary.halfDay} color="text-blue-300" />
          <SummaryCard label="Not Marked" value={summary.notMarked} color="text-slate-300" />
        </div>

        {isManagementUser ? (
          <Card>
            <div className="grid gap-4 md:grid-cols-3">
              <Input label="Date" type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
              <div className="space-y-2"><label className="block text-sm text-slate-300">Employee</label><select className="w-full rounded-xl border border-slate-600 bg-slate-700 px-4 py-3 text-white outline-none focus:border-blue-500" value={employeeFilter} onChange={(event) => setEmployeeFilter(event.target.value)}><option value="">All employees</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.employee_code} — {employee.first_name} {employee.last_name}</option>)}</select></div>
              <div className="space-y-2"><label className="block text-sm text-slate-300">Status</label><select className="w-full rounded-xl border border-slate-600 bg-slate-700 px-4 py-3 text-white outline-none focus:border-blue-500" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="">All statuses</option><AttendanceStatusOptions /></select></div>
            </div>
          </Card>
        ) : (
          <Card>
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
              <Input label="Attendance Date" type="date" value={selectedDate} onChange={(event) => setSelectedDate(event.target.value)} />
              <div className="flex flex-col items-start gap-3 sm:items-end">
                {!todayRecord?.check_in_at ? (
                  <Button className="flex items-center gap-2" disabled={!isTodaySelected || isSubmitting} onClick={() => void handleSelfService("check-in")}><LogIn size={17} /> Check In</Button>
                ) : (
                  <div className="w-full rounded-xl border border-slate-700 bg-slate-950/50 p-3 sm:w-auto">
                    <p className="text-xs text-slate-400">Checked in at <span className="font-semibold text-white">{formatTime(todayRecord.check_in_at)}</span></p>
                    {todayRecord.check_out_at ? (
                      <p className="mt-1 text-xs text-slate-400">Checked out at <span className="font-semibold text-white">{formatTime(todayRecord.check_out_at)}</span> <span className="text-blue-300">({todayRecord.status === "Half Day" ? "Half Day" : "Full Day"})</span></p>
                    ) : (
                      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center">
                        <div className="flex gap-3 text-xs text-slate-300">
                          <label className="flex cursor-pointer items-center gap-1.5"><input type="radio" name="checkout-status" checked={checkOutStatus === "Present"} onChange={() => setCheckOutStatus("Present")} /> Full Day</label>
                          <label className="flex cursor-pointer items-center gap-1.5"><input type="radio" name="checkout-status" checked={checkOutStatus === "Half Day"} onChange={() => setCheckOutStatus("Half Day")} /> Half Day</label>
                        </div>
                        <Button className="flex items-center gap-2" disabled={!isTodaySelected || isSubmitting} onClick={() => void handleSelfService("check-out")}><LogOut size={17} /> Check Out</Button>
                      </div>
                    )}
                  </div>
                )}
                {!isTodaySelected && <p className="text-xs text-slate-400">Check-in and check-out are available only for today.</p>}
              </div>
            </div>
          </Card>
        )}

        <Card>
          {isLoading ? <div className="py-16 text-center text-slate-400">Loading attendance…</div> : attendance.length === 0 ? <div className="py-16 text-center"><CalendarCheck className="mx-auto mb-4 text-slate-500" size={40} /><p className="text-lg font-semibold">No attendance records found</p><p className="mt-2 text-slate-400">{isManagementUser ? "Use Add Attendance to record attendance for this date." : "Check in when you begin work."}</p></div> : <div className="overflow-x-auto"><table className="w-full min-w-53.125 text-left text-sm"><thead className="border-b border-slate-700 text-slate-400"><tr><th className="px-3 py-3 font-medium">Employee</th><th className="px-3 py-3 font-medium">Date</th><th className="px-3 py-3 font-medium">Check In</th><th className="px-3 py-3 font-medium">Check Out</th><th className="px-3 py-3 font-medium">Status</th><th className="px-3 py-3 font-medium">Notes</th>{isManagementUser && <th className="px-3 py-3 text-right font-medium">Actions</th>}</tr></thead><tbody>{attendance.map((record) => <tr key={record.id} className="border-b border-slate-700/70 text-slate-200 last:border-0"><td className="px-3 py-4"><p className="font-semibold text-white">{record.first_name} {record.last_name}</p><p className="mt-1 text-xs text-slate-400">{record.employee_code} · {record.department}</p></td><td className="px-3 py-4">{formatDate(record.attendance_date)}</td><td className="px-3 py-4">{formatTime(record.check_in_at)}</td><td className="px-3 py-4">{formatTime(record.check_out_at)}</td><td className="px-3 py-4"><StatusBadge status={record.status} /></td><td className="max-w-50 truncate px-3 py-4 text-slate-400">{record.notes || "—"}</td>{isManagementUser && <td className="px-3 py-4"><div className="flex justify-end gap-2"><button aria-label={`Edit attendance for ${record.first_name}`} className="rounded-lg p-2 text-blue-300 transition hover:bg-blue-500/15 hover:text-blue-200" onClick={() => openEditForm(record)}><Pencil size={17} /></button>{isAdmin && <button aria-label={`Delete attendance for ${record.first_name}`} className="rounded-lg p-2 text-red-300 transition hover:bg-red-500/15 hover:text-red-200" onClick={() => setRecordToDelete(record)}><Trash2 size={17} /></button>}</div></td>}</tr>)}</tbody></table></div>}
        </Card>
      </div>

      {isFormOpen && <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 p-4"><div className="mx-auto my-8 max-w-3xl rounded-2xl bg-slate-800 p-6 shadow-2xl"><div className="mb-6 flex items-center justify-between"><div><h2 className="text-xl font-bold">{editingRecord ? "Edit Attendance" : "Add Attendance"}</h2><p className="mt-1 text-sm text-slate-400">Record daily attendance and optional working hours.</p></div><button aria-label="Close form" className="rounded-lg p-2 text-slate-400 hover:bg-slate-700 hover:text-white" onClick={() => setIsFormOpen(false)}><X size={20} /></button></div><form className="space-y-6" onSubmit={handleSubmit}><div className="grid gap-4 md:grid-cols-2"><div className="space-y-2"><label className="block text-sm text-slate-300">Employee</label><select required className="w-full rounded-xl border border-slate-600 bg-slate-700 px-4 py-3 text-white outline-none focus:border-blue-500" value={form.employee_id} onChange={(event) => updateForm("employee_id", event.target.value)}><option value="">Select employee</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.employee_code} — {employee.first_name} {employee.last_name}</option>)}</select></div><Input label="Attendance Date" type="date" required value={form.attendance_date} onChange={(event) => updateForm("attendance_date", event.target.value)} /><Input label="Check In" type="datetime-local" value={form.check_in_at} onChange={(event) => updateForm("check_in_at", event.target.value)} /><Input label="Check Out" type="datetime-local" value={form.check_out_at} onChange={(event) => updateForm("check_out_at", event.target.value)} /><div className="space-y-2"><label className="block text-sm text-slate-300">Status</label><select className="w-full rounded-xl border border-slate-600 bg-slate-700 px-4 py-3 text-white outline-none focus:border-blue-500" value={form.status} onChange={(event) => updateForm("status", event.target.value)}><AttendanceStatusOptions /></select></div><div className="space-y-2"><label className="block text-sm text-slate-300">Notes</label><textarea className="min-h-12 w-full rounded-xl border border-slate-600 bg-slate-700 px-4 py-3 text-white outline-none focus:border-blue-500" value={form.notes} onChange={(event) => updateForm("notes", event.target.value)} /></div></div><div className="flex justify-end gap-3"><Button type="button" className="bg-slate-600 hover:bg-slate-500" onClick={() => setIsFormOpen(false)}>Cancel</Button><Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving…" : editingRecord ? "Save Changes" : "Record Attendance"}</Button></div></form></div></div>}

      {recordToDelete && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"><div className="w-full max-w-md rounded-2xl bg-slate-800 p-6 shadow-2xl"><h2 className="text-xl font-bold">Delete attendance record?</h2><p className="mt-3 text-slate-300">This will permanently remove the attendance record for {recordToDelete.first_name} {recordToDelete.last_name} on {formatDate(recordToDelete.attendance_date)}.</p><div className="mt-6 flex justify-end gap-3"><Button type="button" className="bg-slate-600 hover:bg-slate-500" onClick={() => setRecordToDelete(null)}>Cancel</Button><Button type="button" className="bg-red-600 hover:bg-red-700" disabled={isSubmitting} onClick={() => void handleDelete()}>{isSubmitting ? "Deleting…" : "Delete"}</Button></div></div></div>}
    </DashboardLayout>
  );
}

function AttendanceStatusOptions() {
  return <><option value="Present">Present</option><option value="Absent">Absent</option><option value="Leave">Leave</option><option value="Half Day">Half Day</option></>;
}

function SummaryCard({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="rounded-2xl border border-slate-800/90 bg-slate-900/80 p-5 shadow-lg transition-all duration-200 hover:-translate-y-1 hover:border-slate-700">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">{label}</p>
          <p className={`mt-2 text-3xl font-extrabold tracking-tight ${color}`}>{value}</p>
        </div>
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-950 border border-slate-800 text-slate-400">
          <Users size={18} />
        </div>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: AttendanceStatus }) {
  const styles: Record<AttendanceStatus, { bg: string; dot: string }> = {
    Present: { bg: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20", dot: "bg-emerald-400" },
    Absent: { bg: "bg-red-500/10 text-red-400 border-red-500/20", dot: "bg-red-400" },
    Leave: { bg: "bg-amber-500/10 text-amber-400 border-amber-500/20", dot: "bg-amber-400" },
    "Half Day": { bg: "bg-blue-500/10 text-blue-400 border-blue-500/20", dot: "bg-blue-400" },
  };
  const current = styles[status] || styles.Present;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${current.bg}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${current.dot}`} />
      <span>{status}</span>
    </span>
  );
}
