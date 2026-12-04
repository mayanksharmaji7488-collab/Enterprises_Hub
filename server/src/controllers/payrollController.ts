import { Request, Response } from "express";
import { isDuplicateKeyError, isValidObjectId } from "../db";
import { AuthRequest } from "../middleware/auth";
import {
  PayrollCreateInput,
  PayrollFilters,
  PayrollStatus,
  PayrollUpdateInput,
  calculatePayroll as calculatePayrollRecord,
  createPayroll as createPayrollRecord,
  deletePayroll as deletePayrollRecord,
  findEmployeeByUserId,
  getPayrollById,
  getPayrollForEmployee,
  getPayrollSummary as getSummary,
  listPayroll as listPayrollRecords,
  listPayrollEmployees,
  updatePayroll as updatePayrollRecord,
} from "../models/payrollModel";

const payrollStatuses: PayrollStatus[] = ["Draft", "Processed", "Paid"];

const isDatabaseError = (
  error: unknown
): error is { code: string } => {
  return typeof error === "object" && error !== null && "code" in error;
};

const isValidDate = (value: string) => {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
};

const normalizePayrollMonth = (value: unknown) => {
  if (typeof value !== "string") {
    return null;
  }

  const normalized = /^\d{4}-\d{2}$/.test(value)
    ? `${value}-01`
    : value;

  if (!isValidDate(normalized) || normalized.slice(8, 10) !== "01") {
    return null;
  }

  return normalized;
};

const getPositiveId = (value: unknown) => {
  if (!isValidObjectId(value)) {
    return null;
  }

  return value.trim();
};

const getPayrollId = (id: string | string[] | undefined) => {
  return typeof id === "string" ? getPositiveId(id) : null;
};

const getMoney = (value: unknown, field: string) => {
  const amount = value === undefined || value === null || value === ""
    ? 0
    : Number(value);

  if (!Number.isFinite(amount) || amount < 0) {
    return { message: `${field} must be a non-negative number` };
  }

  return { amount };
};

const getStatusAndPaymentDate = (
  body: Record<string, unknown>
): { status?: PayrollStatus; paymentDate?: string | null; message?: string } => {
  const status = String(body.status || "Draft");

  if (!payrollStatuses.includes(status as PayrollStatus)) {
    return { message: "status must be Draft, Processed, or Paid" };
  }

  const paymentDate = body.payment_date;

  if (status === "Paid") {
    if (typeof paymentDate !== "string" || !isValidDate(paymentDate)) {
      return { message: "payment date is required when payroll is marked Paid" };
    }

    return { status: "Paid", paymentDate };
  }

  return { status: status as PayrollStatus, paymentDate: null };
};

const getNotes = (value: unknown) => {
  return typeof value === "string" && value.trim() ? value.trim() : null;
};

const getCreateInput = (
  body: Record<string, unknown>
): { input?: PayrollCreateInput; message?: string } => {
  const employeeId = getPositiveId(body.employee_id);
  const payrollMonth = normalizePayrollMonth(body.payroll_month);
  const allowancesResult = getMoney(body.allowances, "allowances");
  const deductionsResult = getMoney(body.deductions, "deductions");
  const statusResult = getStatusAndPaymentDate(body);

  if (!employeeId) {
    return { message: "employee id must be a positive integer" };
  }

  if (!payrollMonth) {
    return { message: "payroll month must be a valid month" };
  }

  if (allowancesResult.message || deductionsResult.message || statusResult.message) {
    return {
      message: allowancesResult.message || deductionsResult.message || statusResult.message,
    };
  }

  return {
    input: {
      employee_id: employeeId,
      payroll_month: payrollMonth,
      allowances: allowancesResult.amount as number,
      deductions: deductionsResult.amount as number,
      notes: getNotes(body.notes),
      status: statusResult.status as PayrollStatus,
      payment_date: statusResult.paymentDate as string | null,
    },
  };
};

const getUpdateInput = (
  body: Record<string, unknown>
): { input?: PayrollUpdateInput; message?: string } => {
  const allowancesResult = getMoney(body.allowances, "allowances");
  const deductionsResult = getMoney(body.deductions, "deductions");
  const statusResult = getStatusAndPaymentDate(body);

  if (allowancesResult.message || deductionsResult.message || statusResult.message) {
    return {
      message: allowancesResult.message || deductionsResult.message || statusResult.message,
    };
  }

  return {
    input: {
      allowances: allowancesResult.amount as number,
      deductions: deductionsResult.amount as number,
      notes: getNotes(body.notes),
      status: statusResult.status as PayrollStatus,
      payment_date: statusResult.paymentDate as string | null,
    },
  };
};

const getFilters = (
  query: Request["query"]
): { filters?: PayrollFilters; message?: string } => {
  const getValue = (name: string) => {
    const value = query[name];
    return typeof value === "string" ? value : undefined;
  };

  const payrollMonth = getValue("payroll_month");
  const employeeId = getValue("employee_id");
  const status = getValue("status");
  const normalizedMonth = payrollMonth
    ? normalizePayrollMonth(payrollMonth) || undefined
    : undefined;
  const normalizedEmployeeId = employeeId
    ? getPositiveId(employeeId) || undefined
    : undefined;

  if (payrollMonth && !normalizedMonth) {
    return { message: "payroll month must be a valid month" };
  }

  if (employeeId && !normalizedEmployeeId) {
    return { message: "employee id filter must be a positive integer" };
  }

  if (status && !payrollStatuses.includes(status as PayrollStatus)) {
    return { message: "invalid payroll status filter" };
  }

  return {
    filters: {
      payroll_month: normalizedMonth,
      employee_id: normalizedEmployeeId,
      status: status as PayrollStatus | undefined,
    },
  };
};

const handleDatabaseError = (error: unknown, res: Response) => {
  if (isDuplicateKeyError(error)) {
    return res.status(409).json({
      success: false,
      message: "Payroll already exists for this employee and month",
    });
  }

  if (isDatabaseError(error)) {
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Payroll already exists for this employee and month",
      });
    }

    if (error.code === "FOREIGN_KEY_VIOLATION" || error.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "The selected employee does not exist",
      });
    }

    if (error.code === "23514") {
      return res.status(400).json({
        success: false,
        message: "Payroll data does not meet the required constraints",
      });
    }
  }

  console.error("Payroll database error:", error);

  return res.status(500).json({ success: false, message: "Server error" });
};

const getLinkedEmployee = async (req: AuthRequest, res: Response) => {
  if (!req.user) {
    res.status(401).json({ success: false, message: "Authentication token required" });
    return null;
  }

  const result = await findEmployeeByUserId(req.user.userId);

  if (result.rows.length === 0) {
    res.status(404).json({
      success: false,
      message: "No employee profile is linked to this user account",
    });
    return null;
  }

  return result.rows[0] as { id: string; employee_code: string; first_name: string; last_name: string };
};

export const listPayroll = async (req: Request, res: Response) => {
  const { filters, message } = getFilters(req.query);

  if (!filters) {
    return res.status(400).json({ success: false, message });
  }

  try {
    const result = await listPayrollRecords(filters);
    return res.json({ success: true, payroll: result.rows });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const getPayroll = async (req: Request, res: Response) => {
  const payrollId = getPayrollId(req.params.id);

  if (!payrollId) {
    return res.status(400).json({ success: false, message: "Invalid payroll id" });
  }

  try {
    const result = await getPayrollById(payrollId);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Payroll record not found" });
    }

    return res.json({ success: true, payroll: result.rows[0] });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const getPayrollCalculation = async (req: Request, res: Response) => {
  const employeeId = getPositiveId(req.query.employee_id);
  const payrollMonth = normalizePayrollMonth(req.query.payroll_month);
  const allowancesResult = getMoney(req.query.allowances, "allowances");
  const deductionsResult = getMoney(req.query.deductions, "deductions");

  if (!employeeId || !payrollMonth) {
    return res.status(400).json({
      success: false,
      message: "employee id and payroll month are required",
    });
  }

  if (allowancesResult.message || deductionsResult.message) {
    return res.status(400).json({
      success: false,
      message: allowancesResult.message || deductionsResult.message,
    });
  }

  try {
    const result = await calculatePayrollRecord(
      employeeId,
      payrollMonth,
      allowancesResult.amount as number,
      deductionsResult.amount as number
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    if (Number(result.rows[0].net_salary) < 0) {
      return res.status(400).json({
        success: false,
        message: "Deductions cannot make net salary negative",
      });
    }

    return res.json({ success: true, calculation: result.rows[0] });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const createPayroll = async (req: Request, res: Response) => {
  const { input, message } = getCreateInput(req.body);

  if (!input) {
    return res.status(400).json({ success: false, message });
  }

  try {
    const calculationResult = await calculatePayrollRecord(
      input.employee_id,
      input.payroll_month,
      input.allowances,
      input.deductions
    );

    if (calculationResult.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Employee not found" });
    }

    const calculation = calculationResult.rows[0];

    if (Number(calculation.net_salary) < 0) {
      return res.status(400).json({
        success: false,
        message: "Deductions cannot make net salary negative",
      });
    }

    const created = await createPayrollRecord(calculation, input);
    const payroll = await getPayrollById(created.rows[0].id as string);

    return res.status(201).json({
      success: true,
      message: "Payroll generated successfully",
      payroll: payroll.rows[0],
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const updatePayroll = async (req: Request, res: Response) => {
  const payrollId = getPayrollId(req.params.id);
  const { input, message } = getUpdateInput(req.body);

  if (!payrollId) {
    return res.status(400).json({
      success: false,
      message: "Invalid payroll id",
    });
  }

  if (!input) {
    return res.status(400).json({
      success: false,
      message,
    });
  }

  try {
    const existing = await getPayrollById(payrollId);

    if (existing.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Payroll record not found",
      });
    }

    const existingStatus = existing.rows[0].status;
    const requestedStatus = input.status;

    // Paid payroll records are permanently locked.
    if (existingStatus === "Paid") {
      return res.status(400).json({
        success: false,
        message: "Paid payroll records cannot be edited",
      });
    }

    // Processed payroll can only be moved to Paid.
    if (existingStatus === "Processed") {
      if (requestedStatus !== "Paid") {
        return res.status(400).json({
          success: false,
          message: "Processed payroll can only be marked Paid",
        });
      }

      if (!input.payment_date) {
        return res.status(400).json({
          success: false,
          message: "Payment date is required when payroll is marked Paid",
        });
      }

      const result = await updatePayrollRecord(payrollId, input);

      if (result.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Unable to mark payroll as Paid",
        });
      }

      const payroll = await getPayrollById(payrollId);

      return res.json({
        success: true,
        message: "Payroll marked as Paid successfully",
        payroll: payroll.rows[0],
      });
    }

    // Draft payroll can be edited normally.
    if (existingStatus === "Draft") {
      const result = await updatePayrollRecord(payrollId, input);

      if (result.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Deductions cannot make net salary negative",
        });
      }

      const payroll = await getPayrollById(payrollId);

      return res.json({
        success: true,
        message: "Payroll updated successfully",
        payroll: payroll.rows[0],
      });
    }

    return res.status(400).json({
      success: false,
      message: "Invalid payroll status",
    });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const deletePayroll = async (req: Request, res: Response) => {
  const payrollId = getPayrollId(req.params.id);

  if (!payrollId) {
    return res.status(400).json({ success: false, message: "Invalid payroll id" });
  }

  try {
    const existing = await getPayrollById(payrollId);

    if (existing.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Payroll record not found" });
    }

    if (existing.rows[0].status !== "Draft") {
      return res.status(400).json({
        success: false,
        message: "Only Draft payroll records can be deleted",
      });
    }

    await deletePayrollRecord(payrollId);

    return res.json({ success: true, message: "Payroll deleted successfully" });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const getPayrollSummary = async (req: Request, res: Response) => {
  const { filters, message } = getFilters(req.query);

  if (!filters) {
    return res.status(400).json({ success: false, message });
  }

  try {
    const result = await getSummary(filters);
    return res.json({ success: true, summary: result.rows[0] });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const getMyPayroll = async (req: AuthRequest, res: Response) => {
  try {
    const employee = await getLinkedEmployee(req, res);

    if (!employee) {
      return;
    }

    const result = await getPayrollForEmployee(employee.id);

    return res.json({ success: true, employee, payroll: result.rows });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};

export const getPayrollEmployees = async (_req: Request, res: Response) => {
  try {
    const result = await listPayrollEmployees();
    return res.json({ success: true, employees: result.rows });
  } catch (error) {
    return handleDatabaseError(error, res);
  }
};
