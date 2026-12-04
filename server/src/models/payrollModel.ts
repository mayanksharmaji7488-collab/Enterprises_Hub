import { isValidObjectId, toObjectId } from "../db";
import {
  AttendanceModel,
  EmployeeModel,
  PayrollModel,
  serializeDoc,
  serializeId,
} from "../schemas";

export type PayrollStatus = "Draft" | "Processed" | "Paid";

export interface PayrollFilters {
  payroll_month?: string;
  employee_id?: string;
  status?: PayrollStatus;
}

export interface PayrollCreateInput {
  employee_id: string;
  payroll_month: string;
  allowances: number;
  deductions: number;
  status: PayrollStatus;
  payment_date: string | null;
  notes: string | null;
}

export interface PayrollUpdateInput {
  allowances: number;
  deductions: number;
  status: PayrollStatus;
  payment_date: string | null;
  notes: string | null;
}

const buildPayrollMatch = (filters: PayrollFilters) => {
  const match: Record<string, any> = {};

  if (filters.payroll_month) {
    match.payroll_month = filters.payroll_month;
  }

  if (filters.employee_id) {
    if (!isValidObjectId(filters.employee_id)) {
      match.employee_id = null;
    } else {
      match.employee_id = toObjectId(filters.employee_id);
    }
  }

  if (filters.status) {
    match.status = filters.status;
  }

  return match;
};

const serializePopulatedPayroll = (doc: Record<string, any>): Record<string, any> => {
  const emp =
    doc.employee_id && typeof doc.employee_id === "object"
      ? doc.employee_id
      : null;
  const serialized = serializeDoc(doc)!;
  return {
    ...serialized,
    employee_id: emp ? String(emp._id) : serializeId(serialized.employee_id)!,
    employee_code: emp?.employee_code ?? null,
    first_name: emp?.first_name ?? null,
    last_name: emp?.last_name ?? null,
    department: emp?.department ?? null,
    position: emp?.position ?? null,
  };
};

const getMonthBounds = (payrollMonth: string) => {
  const [yearStr, monthStr] = payrollMonth.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr); // 1-12

  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  let workingDays = 0;
  for (let day = 1; day <= daysInMonth; day += 1) {
    const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    if (dow >= 1 && dow <= 5) {
      workingDays += 1;
    }
  }

  const startDate = `${yearStr}-${monthStr}-01`;
  const endDate = `${yearStr}-${monthStr}-${String(daysInMonth).padStart(
    2,
    "0"
  )}`;

  return { workingDays, startDate, endDate };
};

export const listPayroll = async (filters: PayrollFilters) => {
  const match = buildPayrollMatch(filters);
  const docs = await PayrollModel.find(match)
    .populate(
      "employee_id",
      "employee_code first_name last_name department position"
    )
    .lean();

  const rows = docs.map(serializePopulatedPayroll).sort((a, b) => {
    if (a.payroll_month !== b.payroll_month) {
      return a.payroll_month < b.payroll_month ? 1 : -1;
    }
    const firstCmp = (a.first_name || "").localeCompare(b.first_name || "");
    if (firstCmp !== 0) return firstCmp;
    return (a.last_name || "").localeCompare(b.last_name || "");
  });

  return { rows };
};

export const getPayrollById = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const doc = await PayrollModel.findById(id)
    .populate(
      "employee_id",
      "employee_code first_name last_name department position"
    )
    .lean();

  return {
    rows: doc ? [serializePopulatedPayroll(doc)] : [],
  };
};

export const getPayrollSummary = async (filters: PayrollFilters) => {
  const match = buildPayrollMatch(filters);

  const agg = await PayrollModel.aggregate([
    { $match: match },
    {
      $group: {
        _id: null,
        total_records: { $sum: 1 },
        total_payroll: { $sum: "$net_salary" },
        draft: { $sum: { $cond: [{ $eq: ["$status", "Draft"] }, 1, 0] } },
        processed: {
          $sum: { $cond: [{ $eq: ["$status", "Processed"] }, 1, 0] },
        },
        paid: { $sum: { $cond: [{ $eq: ["$status", "Paid"] }, 1, 0] } },
      },
    },
  ]);

  const row = agg[0]
    ? {
        total_records: agg[0].total_records,
        total_payroll: Number(agg[0].total_payroll).toFixed(2),
        draft: agg[0].draft,
        processed: agg[0].processed,
        paid: agg[0].paid,
      }
    : {
        total_records: 0,
        total_payroll: "0.00",
        draft: 0,
        processed: 0,
        paid: 0,
      };

  return { rows: [row] };
};

export const findEmployeeByUserId = async (userId: string) => {
  if (!isValidObjectId(userId)) {
    return { rows: [] };
  }

  const doc = await EmployeeModel.findOne({ user_id: userId })
    .select("employee_code first_name last_name")
    .lean();

  return {
    rows: doc
      ? [
          {
            id: String(doc._id),
            employee_code: doc.employee_code,
            first_name: doc.first_name,
            last_name: doc.last_name,
          },
        ]
      : [],
  };
};

export const getPayrollForEmployee = async (employeeId: string) => {
  if (!isValidObjectId(employeeId)) {
    return { rows: [] };
  }

  const docs = await PayrollModel.find({ employee_id: employeeId })
    .populate(
      "employee_id",
      "employee_code first_name last_name department position"
    )
    .sort({ payroll_month: -1 })
    .lean();

  return {
    rows: docs.map(serializePopulatedPayroll),
  };
};

export const listPayrollEmployees = async () => {
  const docs = await EmployeeModel.find({ status: "Active" })
    .select("employee_code first_name last_name department position salary status")
    .sort({ first_name: 1, last_name: 1 })
    .lean();

  return {
    rows: docs.map((doc) => serializeDoc(doc)!),
  };
};

export const findEmployeeById = async (employeeId: string) => {
  if (!isValidObjectId(employeeId)) {
    return { rows: [] };
  }

  const doc = await EmployeeModel.findById(employeeId)
    .select("employee_code first_name last_name department position salary status")
    .lean();

  return {
    rows: doc ? [serializeDoc(doc)!] : [],
  };
};

export const calculatePayroll = async (
  employeeId: string,
  payrollMonth: string,
  allowances: number,
  deductions: number
) => {
  if (!isValidObjectId(employeeId)) {
    return { rows: [] };
  }

  const employee = await EmployeeModel.findById(employeeId)
    .select("employee_code first_name last_name department position salary status")
    .lean();

  if (!employee) {
    return { rows: [] };
  }

  const { workingDays, startDate, endDate } = getMonthBounds(payrollMonth);

  const attendanceAgg = await AttendanceModel.aggregate([
    {
      $match: {
        employee_id: toObjectId(employeeId),
        attendance_date: { $gte: startDate, $lte: endDate },
      },
    },
    {
      $group: {
        _id: null,
        present_days: {
          $sum: { $cond: [{ $eq: ["$status", "Present"] }, 1, 0] },
        },
        absent_days: {
          $sum: { $cond: [{ $eq: ["$status", "Absent"] }, 1, 0] },
        },
        leave_days: {
          $sum: { $cond: [{ $eq: ["$status", "Leave"] }, 1, 0] },
        },
        half_days: {
          $sum: { $cond: [{ $eq: ["$status", "Half Day"] }, 1, 0] },
        },
      },
    },
  ]);

  const att = attendanceAgg[0] || {};
  const presentDays = Number(att.present_days || 0);
  const absentDays = Number(att.absent_days || 0);
  const leaveDays = Number(att.leave_days || 0);
  const halfDays = Number(att.half_days || 0);

  const baseSalary = Number(employee.salary || 0);
  const dailyRate = workingDays > 0 ? baseSalary / workingDays : 0;
  const attendanceDeduction = dailyRate * (absentDays + halfDays * 0.5);
  const grossSalary = baseSalary + allowances;
  const netSalary = grossSalary - attendanceDeduction - deductions;

  return {
    rows: [
      {
        employee_id: String(employee._id),
        employee_code: employee.employee_code,
        first_name: employee.first_name,
        last_name: employee.last_name,
        department: employee.department,
        position: employee.position,
        payroll_month: payrollMonth,
        base_salary: Number(baseSalary.toFixed(2)),
        working_days: workingDays,
        present_days: presentDays,
        absent_days: absentDays,
        leave_days: leaveDays,
        half_days: halfDays,
        attendance_deduction: Number(attendanceDeduction.toFixed(2)),
        allowances: Number(allowances.toFixed(2)),
        deductions: Number(deductions.toFixed(2)),
        gross_salary: Number(grossSalary.toFixed(2)),
        net_salary: Number(netSalary.toFixed(2)),
      },
    ],
  };
};

export const createPayroll = async (
  calculation: {
    employee_id: string;
    payroll_month: string;
    base_salary: number;
    working_days: number;
    present_days: number;
    absent_days: number;
    leave_days: number;
    half_days: number;
    attendance_deduction: number;
    allowances: number;
    deductions: number;
    gross_salary: number;
    net_salary: number;
  },
  input: PayrollCreateInput
) => {
  const created = await PayrollModel.create({
    employee_id: toObjectId(calculation.employee_id),
    payroll_month: calculation.payroll_month,
    base_salary: calculation.base_salary,
    working_days: calculation.working_days,
    present_days: calculation.present_days,
    absent_days: calculation.absent_days,
    leave_days: calculation.leave_days,
    half_days: calculation.half_days,
    attendance_deduction: calculation.attendance_deduction,
    allowances: input.allowances,
    deductions: input.deductions,
    gross_salary: calculation.gross_salary,
    net_salary: calculation.net_salary,
    status: input.status,
    payment_date: input.payment_date,
    notes: input.notes,
  });

  return {
    rows: [{ id: String(created._id) }],
  };
};

export const updatePayroll = async (id: string, input: PayrollUpdateInput) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const existing = await PayrollModel.findById(id)
    .select("base_salary working_days attendance_deduction")
    .lean();

  if (!existing) {
    return { rows: [] };
  }

  const grossSalary = Number(existing.base_salary) + Number(input.allowances);
  const netSalary =
    grossSalary -
    Number(existing.attendance_deduction) -
    Number(input.deductions);

  if (netSalary < 0) {
    return { rows: [] };
  }

  const updated = await PayrollModel.findByIdAndUpdate(
    id,
    {
      allowances: input.allowances,
      deductions: input.deductions,
      gross_salary: grossSalary,
      net_salary: netSalary,
      status: input.status,
      payment_date: input.payment_date,
      notes: input.notes,
    },
    { new: true, runValidators: true }
  )
    .select("_id")
    .lean();

  return {
    rows: updated ? [{ id: String(updated._id) }] : [],
  };
};

export const deletePayroll = async (id: string) => {
  if (!isValidObjectId(id)) {
    return { rows: [] };
  }

  const deleted = await PayrollModel.findByIdAndDelete(id)
    .select("_id")
    .lean();

  return {
    rows: deleted ? [{ id: String(deleted._id) }] : [],
  };
};
