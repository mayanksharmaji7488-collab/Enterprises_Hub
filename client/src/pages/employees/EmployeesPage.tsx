import { useEffect, useState, type FormEvent } from "react";
import axios from "axios";
import { Eye, Pencil, Plus, Trash2, Users, X } from "lucide-react";
import DashboardLayout from "../../components/layout/DashboardLayout";
import Button from "../../components/ui/Button";
import Card from "../../components/ui/Card";
import Input from "../../components/ui/Input";

const API_URL = "http://localhost:5000/api/employees";
const CREATE_DEPARTMENT_VALUE = "__create_new_department__";

type EmployeeStatus = "Active" | "Inactive";
type ProvisionedAccountRole = "Employee" | "Manager";

interface Employee {
  id: number;
  user_id: number | null;
  employee_code: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  department: string;
  position: string;
  joining_date: string;
  salary: string | number;
  status: EmployeeStatus;
  role: string | null;
  created_at: string;
  updated_at: string;
}

interface EmployeeForm {
  user_id: string;
  employee_code: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  department: string;
  position: string;
  joining_date: string;
  salary: string;
  status: EmployeeStatus;
  role: ProvisionedAccountRole;
  temporary_password: string;
  confirm_temporary_password: string;
}

interface CreatedAccount {
  employee_code: string;
  email: string;
  role: ProvisionedAccountRole;
}

interface DepartmentOption {
  name: string;
}

const emptyForm: EmployeeForm = {
  user_id: "",
  employee_code: "",
  first_name: "",
  last_name: "",
  email: "",
  phone: "",
  department: "",
  position: "",
  joining_date: "",
  salary: "",
  status: "Active",
  role: "Employee",
  temporary_password: "",
  confirm_temporary_password: "",
};

const getErrorMessage = (error: unknown) => {
  if (axios.isAxiosError(error)) {
    return error.response?.data?.message || "Unable to complete the request";
  }

  return "Something went wrong. Please try again.";
};

const toForm = (employee: Employee): EmployeeForm => ({
  user_id: employee.user_id?.toString() || "",
  employee_code: employee.employee_code,
  first_name: employee.first_name,
  last_name: employee.last_name,
  email: employee.email,
  phone: employee.phone,
  department: employee.department,
  position: employee.position,
  joining_date: employee.joining_date.slice(0, 10),
  salary: String(employee.salary),
  status: employee.status,
  role: employee.role === "Manager" ? "Manager" : "Employee",
  temporary_password: "",
  confirm_temporary_password: "",
});

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<string[]>([]);
  const [form, setForm] = useState<EmployeeForm>(emptyForm);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [detailsEmployee, setDetailsEmployee] = useState<Employee | null>(null);
  const [employeeToDelete, setEmployeeToDelete] = useState<Employee | null>(null);
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [createdAccount, setCreatedAccount] = useState<CreatedAccount | null>(null);
  const [isDepartmentFormOpen, setIsDepartmentFormOpen] = useState(false);
  const [newDepartmentName, setNewDepartmentName] = useState("");
  const [departmentFormError, setDepartmentFormError] = useState("");
  const [isCreatingDepartment, setIsCreatingDepartment] = useState(false);

  const storedUser = localStorage.getItem("user");
  const isAdmin = (() => {
    try {
      return storedUser ? JSON.parse(storedUser).role === "Admin" : false;
    } catch {
      return false;
    }
  })();
  const departmentOptions = Array.from(
    new Set(
      employees
        .map((employee) => employee.department.trim())
        .filter(Boolean)
        .concat(departments)
        .concat(editingEmployee?.department.trim() || "")
    )
  ).sort((first, second) => first.localeCompare(second));

  const authConfig = () => ({
    headers: {
      Authorization: `Bearer ${localStorage.getItem("token") || ""}`,
    },
  });

  const loadEmployees = async () => {
    setIsLoading(true);
    setError("");

    try {
      const [employeeResponse, departmentResponse] = await Promise.all([
        axios.get(API_URL, authConfig()),
        axios.get(`${API_URL}/departments`, authConfig()),
      ]);
      setEmployees(employeeResponse.data.employees);
      setDepartments(
        (departmentResponse.data.departments as DepartmentOption[]).map(
          (department) => department.name,
        ),
      );
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    void loadEmployees();
  }, []);

  const getEmployee = async (id: number) => {
    const response = await axios.get(`${API_URL}/${id}`, authConfig());
    return response.data.employee as Employee;
  };

  const openCreateForm = () => {
    if (!isAdmin) {
      setError("Only administrators can create employee accounts.");
      return;
    }

    setEditingEmployee(null);
    setForm(emptyForm);
    setError("");
    setCreatedAccount(null);
    setIsFormOpen(true);
  };

  const openEditForm = async (id: number) => {
    setError("");

    try {
      const employee = await getEmployee(id);
      setEditingEmployee(employee);
      setForm(toForm(employee));
      setIsFormOpen(true);
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  };

  const openDetails = async (id: number) => {
    setError("");

    try {
      setDetailsEmployee(await getEmployee(id));
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    }
  };

  const updateForm = (field: keyof EmployeeForm, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const openDepartmentForm = () => {
    setNewDepartmentName("");
    setDepartmentFormError("");
    setIsDepartmentFormOpen(true);
  };

  const closeDepartmentForm = () => {
    if (isCreatingDepartment) {
      return;
    }

    setIsDepartmentFormOpen(false);
    setDepartmentFormError("");
  };

  const handleDepartmentChange = (value: string) => {
    if (value === CREATE_DEPARTMENT_VALUE) {
      openDepartmentForm();
      return;
    }

    updateForm("department", value);
  };

  const handleCreateDepartment = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newDepartmentName.trim();

    if (!name) {
      setDepartmentFormError("Department name is required.");
      return;
    }

    if (departmentOptions.some((department) => department.toLowerCase() === name.toLowerCase())) {
      setDepartmentFormError("A department with this name already exists.");
      return;
    }

    setIsCreatingDepartment(true);
    setDepartmentFormError("");

    try {
      const response = await axios.post(`${API_URL}/departments`, { name }, authConfig());
      const department = (response.data.department as DepartmentOption).name;
      setDepartments((current) => [...current, department]);
      updateForm("department", department);
      setIsDepartmentFormOpen(false);
      setNewDepartmentName("");
    } catch (requestError) {
      setDepartmentFormError(getErrorMessage(requestError));
    } finally {
      setIsCreatingDepartment(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!editingEmployee && !isAdmin) {
      setError("Only administrators can create employee accounts.");
      return;
    }

    if (
      !editingEmployee &&
      form.temporary_password !== form.confirm_temporary_password
    ) {
      setError("Temporary password and confirmation do not match.");
      return;
    }

    setIsSubmitting(true);
    setError("");

    const payload = editingEmployee
      ? {
          user_id: form.user_id ? Number(form.user_id) : null,
          employee_code: form.employee_code,
          first_name: form.first_name,
          last_name: form.last_name,
          email: form.email,
          phone: form.phone,
          department: form.department,
          position: form.position,
          joining_date: form.joining_date,
          salary: Number(form.salary),
          status: form.status,
        }
      : {
          first_name: form.first_name,
          last_name: form.last_name,
          phone: form.phone,
          department: form.department,
          position: form.position,
          joining_date: form.joining_date,
          salary: Number(form.salary),
          status: form.status,
          role: form.role,
          temporary_password: form.temporary_password,
        };

    try {
      if (editingEmployee) {
        await axios.put(`${API_URL}/${editingEmployee.id}`, payload, authConfig());
        if (
          isAdmin &&
          editingEmployee.user_id &&
          form.role !== editingEmployee.role
        ) {
          await axios.patch(
            `${API_URL}/${editingEmployee.id}/role`,
            { role: form.role },
            authConfig(),
          );
        }
      } else {
        const response = await axios.post(API_URL, payload, authConfig());
        setCreatedAccount({
          employee_code: response.data.employee.employee_code,
          email: response.data.account.email,
          role: response.data.account.role,
        });
      }

      setIsFormOpen(false);
      setEditingEmployee(null);
      setForm(emptyForm);
      await loadEmployees();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!employeeToDelete) {
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      await axios.delete(`${API_URL}/${employeeToDelete.id}`, authConfig());
      setEmployeeToDelete(null);
      await loadEmployees();
    } catch (requestError) {
      setError(getErrorMessage(requestError));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-medium text-blue-400">Human resources</p>
            <h1 className="mt-1 text-3xl font-bold">Employee Management</h1>
            <p className="mt-2 text-slate-400">Create and maintain employee records across your organization.</p>
          </div>
          {isAdmin && <Button className="flex items-center justify-center gap-2" onClick={openCreateForm}>
            <Plus size={18} /> Add Employee
          </Button>}
        </div>

        {error && <div className="rounded-xl border border-red-500/50 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}
        {createdAccount && <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100"><p className="font-semibold">{createdAccount.role} account created</p><p className="mt-1">Employee code: {createdAccount.employee_code}</p><p>Company login: {createdAccount.email}</p><p className="mt-1 text-emerald-200/80">This is an application login identifier; an email inbox was not provisioned.</p></div>}

        <Card>
          {isLoading ? (
            <div className="py-16 text-center text-slate-400">Loading employees…</div>
          ) : employees.length === 0 ? (
            <div className="py-16 text-center">
              <Users className="mx-auto mb-4 text-slate-500" size={40} />
              <p className="text-lg font-semibold">No employees yet</p>
              <p className="mt-2 text-slate-400">Add your first employee to get started.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-width :900px text-left text-sm">
                <thead className="border-b border-slate-700 text-slate-400"><tr>
                  <th className="px-3 py-3 font-medium">Employee</th><th className="px-3 py-3 font-medium">Code</th><th className="px-3 py-3 font-medium">Department</th><th className="px-3 py-3 font-medium">Position</th><th className="px-3 py-3 font-medium">Joining Date</th><th className="px-3 py-3 font-medium">Status</th><th className="px-3 py-3 text-right font-medium">Actions</th>
                </tr></thead>
                <tbody>
                  {employees.map((employee) => (
                    <tr key={employee.id} className="border-b border-slate-700/70 text-slate-200 last:border-0">
                      <td className="px-3 py-4"><p className="font-semibold text-white">{employee.first_name} {employee.last_name}</p><p className="mt-1 text-xs text-slate-400">{employee.email}</p></td>
                      <td className="px-3 py-4">{employee.employee_code}</td><td className="px-3 py-4">{employee.department}</td><td className="px-3 py-4">{employee.position}</td><td className="px-3 py-4">{formatDate(employee.joining_date)}</td>
                      <td className="px-3 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${employee.status === "Active" ? "bg-emerald-500/15 text-emerald-300" : "bg-slate-600 text-slate-300"}`}>{employee.status}</span></td>
                      <td className="px-3 py-4"><div className="flex justify-end gap-2">
                        <button aria-label={`View ${employee.first_name}`} className="rounded-lg p-2 text-slate-300 transition hover:bg-slate-700 hover:text-white" onClick={() => void openDetails(employee.id)}><Eye size={17} /></button>
                        <button aria-label={`Edit ${employee.first_name}`} className="rounded-lg p-2 text-blue-300 transition hover:bg-blue-500/15 hover:text-blue-200" onClick={() => void openEditForm(employee.id)}><Pencil size={17} /></button>
                        {isAdmin && <button aria-label={`Delete ${employee.first_name}`} className="rounded-lg p-2 text-red-300 transition hover:bg-red-500/15 hover:text-red-200" onClick={() => { setError(""); setEmployeeToDelete(employee); }}><Trash2 size={17} /></button>}
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {isFormOpen && <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-950/80 p-4"><div className="mx-auto my-8 max-w-4xl rounded-2xl bg-slate-800 p-6 shadow-2xl">
        <div className="mb-6 flex items-center justify-between"><div><h2 className="text-xl font-bold">{editingEmployee ? "Edit Employee" : "Add Employee Account"}</h2><p className="mt-1 text-sm text-slate-400">{editingEmployee ? "Update the employee record without changing account credentials." : "An Employee or Manager login account will be created with generated company identifiers."}</p></div><button aria-label="Close form" className="rounded-lg p-2 text-slate-400 hover:bg-slate-700 hover:text-white" onClick={() => setIsFormOpen(false)}><X size={20} /></button></div>
        <form className="space-y-6" onSubmit={handleSubmit}><div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {editingEmployee && <><Input label="Employee Code" required value={form.employee_code} onChange={(event) => updateForm("employee_code", event.target.value)} /><Input label="Linked User ID (optional)" type="number" min="1" value={form.user_id} onChange={(event) => updateForm("user_id", event.target.value)} /><Input label="Email" type="email" required value={form.email} onChange={(event) => updateForm("email", event.target.value)} /></>}
          <Input label="First Name" required value={form.first_name} onChange={(event) => updateForm("first_name", event.target.value)} />
          <Input label="Last Name" required value={form.last_name} onChange={(event) => updateForm("last_name", event.target.value)} />
          <Input label="Phone" type="tel" required value={form.phone} onChange={(event) => updateForm("phone", event.target.value)} />
          <div className="space-y-2"><label className="block text-sm text-slate-300">Department</label><select required className="w-full rounded-xl border border-slate-600 bg-slate-700 px-4 py-3 text-white outline-none transition focus:border-blue-500" value={form.department} onChange={(event) => handleDepartmentChange(event.target.value)}><option value="">Select department</option>{departmentOptions.map((department) => <option key={department} value={department}>{department}</option>)}{isAdmin && <option value={CREATE_DEPARTMENT_VALUE}>+ Create New Department</option>}</select></div>
          <Input label="Position" required value={form.position} onChange={(event) => updateForm("position", event.target.value)} />
          <Input label="Joining Date" type="date" required value={form.joining_date} onChange={(event) => updateForm("joining_date", event.target.value)} />
          <Input label="Salary" type="number" min="0" step="0.01" required value={form.salary} onChange={(event) => updateForm("salary", event.target.value)} />
          <div className="space-y-2"><label className="block text-sm text-slate-300">Status</label><select className="w-full rounded-xl border border-slate-600 bg-slate-700 px-4 py-3 text-white outline-none transition focus:border-blue-500" value={form.status} onChange={(event) => updateForm("status", event.target.value)}><option value="Active">Active</option><option value="Inactive">Inactive</option></select></div>
          <div className="space-y-2"><label className="block text-sm text-slate-300">Account Role</label><select className="w-full rounded-xl border border-slate-600 bg-slate-700 px-4 py-3 text-white outline-none transition focus:border-blue-500 disabled:cursor-not-allowed disabled:opacity-60" value={form.role} disabled={!editingEmployee ? false : !isAdmin || !editingEmployee.user_id} onChange={(event) => updateForm("role", event.target.value)}><option value="Employee">Employee</option><option value="Manager">Manager</option></select>{editingEmployee && !editingEmployee.user_id && <p className="text-xs text-slate-400">No linked login account is available to update.</p>}</div>
          {!editingEmployee && <><Input label="Temporary Password" type="password" minLength={12} required placeholder="12+ characters, upper/lowercase and number" value={form.temporary_password} onChange={(event) => updateForm("temporary_password", event.target.value)} /><Input label="Confirm Temporary Password" type="password" minLength={12} required value={form.confirm_temporary_password} onChange={(event) => updateForm("confirm_temporary_password", event.target.value)} /></>}
        </div><div className="flex justify-end gap-3"><Button type="button" className="bg-slate-600 hover:bg-slate-500" onClick={() => setIsFormOpen(false)}>Cancel</Button><Button type="submit" disabled={isSubmitting}>{isSubmitting ? "Saving…" : editingEmployee ? "Save Changes" : "Create Employee"}</Button></div></form>
      </div></div>}

      {isDepartmentFormOpen && <div className="fixed inset-0 z-60 flex items-center justify-center bg-slate-950/80 p-4"><div className="w-full max-w-md rounded-2xl border border-amber-400/20 bg-slate-800 p-6 shadow-2xl"><div className="flex items-start justify-between"><div><p className="text-sm font-medium text-amber-400">Employee management</p><h2 className="mt-1 text-xl font-bold">Create Department</h2><p className="mt-1 text-sm text-slate-400">Add a department for future employee records.</p></div><button type="button" aria-label="Close department form" className="rounded-lg p-2 text-slate-400 hover:bg-slate-700 hover:text-white" disabled={isCreatingDepartment} onClick={closeDepartmentForm}><X size={20} /></button></div><form className="mt-6 space-y-5" onSubmit={handleCreateDepartment}>{departmentFormError && <div role="alert" className="rounded-xl border border-red-500/50 bg-red-500/10 px-4 py-3 text-sm text-red-200">{departmentFormError}</div>}<Input label="Department Name" required autoFocus value={newDepartmentName} onChange={(event) => { setNewDepartmentName(event.target.value); setDepartmentFormError(""); }} /><div className="flex justify-end gap-3"><Button type="button" className="bg-slate-600 hover:bg-slate-500" disabled={isCreatingDepartment} onClick={closeDepartmentForm}>Cancel</Button><Button type="submit" disabled={isCreatingDepartment}>{isCreatingDepartment ? "Saving…" : "Save Department"}</Button></div></form></div></div>}

      {detailsEmployee && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"><div className="w-full max-w-2xl rounded-2xl bg-slate-800 p-6 shadow-2xl">
        <div className="flex items-start justify-between"><div><p className="text-sm font-medium text-blue-400">{detailsEmployee.employee_code}</p><h2 className="mt-1 text-2xl font-bold">{detailsEmployee.first_name} {detailsEmployee.last_name}</h2></div><button aria-label="Close details" className="rounded-lg p-2 text-slate-400 hover:bg-slate-700 hover:text-white" onClick={() => setDetailsEmployee(null)}><X size={20} /></button></div>
        <div className="mt-6 grid gap-5 text-sm sm:grid-cols-2"><Detail label="Email" value={detailsEmployee.email} /><Detail label="Phone" value={detailsEmployee.phone} /><Detail label="Department" value={detailsEmployee.department} /><Detail label="Position" value={detailsEmployee.position} /><Detail label="Joining Date" value={formatDate(detailsEmployee.joining_date)} /><Detail label="Salary" value={`₹${Number(detailsEmployee.salary).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`} /><Detail label="Status" value={detailsEmployee.status} /><Detail label="Linked User ID" value={detailsEmployee.user_id?.toString() || "No login account linked"} /><Detail label="Created" value={formatDate(detailsEmployee.created_at)} /><Detail label="Last Updated" value={formatDate(detailsEmployee.updated_at)} /></div>
      </div></div>}

      {employeeToDelete && <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4"><div className="w-full max-w-md rounded-2xl bg-slate-800 p-6 shadow-2xl"><h2 className="text-xl font-bold">Delete employee?</h2><p className="mt-3 text-slate-300">This will permanently delete {employeeToDelete.first_name} {employeeToDelete.last_name}'s employee record. This action cannot be undone. Employees with attendance or payroll history should be marked Inactive instead.</p>{error && <div role="alert" className="mt-4 rounded-lg border border-red-500/50 bg-red-500/10 px-4 py-3 text-sm text-red-200">{error}</div>}<div className="mt-6 flex justify-end gap-3"><Button type="button" className="bg-slate-600 hover:bg-slate-500" onClick={() => setEmployeeToDelete(null)}>Cancel</Button><Button type="button" className="bg-red-600 hover:bg-red-700" disabled={isSubmitting} onClick={() => void handleDelete()}>{isSubmitting ? "Deleting…" : "Delete"}</Button></div></div></div>}
    </DashboardLayout>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div><p className="text-slate-400">{label}</p><p className="mt-1 font-medium text-white">{value}</p></div>;
}
