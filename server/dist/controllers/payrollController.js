"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPayrollEmployees = exports.getMyPayroll = exports.getPayrollSummary = exports.deletePayroll = exports.updatePayroll = exports.createPayroll = exports.getPayrollCalculation = exports.getPayroll = exports.listPayroll = void 0;
const payrollModel_1 = require("../models/payrollModel");
const payrollStatuses = ["Draft", "Processed", "Paid"];
const isDatabaseError = (error) => {
    return typeof error === "object" && error !== null && "code" in error;
};
const isValidDate = (value) => {
    return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
};
const normalizePayrollMonth = (value) => {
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
const getPositiveId = (value) => {
    const id = Number(value);
    return Number.isInteger(id) && id > 0 ? id : null;
};
const getPayrollId = (id) => {
    return typeof id === "string" ? getPositiveId(id) : null;
};
const getMoney = (value, field) => {
    const amount = value === undefined || value === null || value === ""
        ? 0
        : Number(value);
    if (!Number.isFinite(amount) || amount < 0) {
        return { message: `${field} must be a non-negative number` };
    }
    return { amount };
};
const getStatusAndPaymentDate = (body) => {
    const status = String(body.status || "Draft");
    if (!payrollStatuses.includes(status)) {
        return { message: "status must be Draft, Processed, or Paid" };
    }
    const paymentDate = body.payment_date;
    if (status === "Paid") {
        if (typeof paymentDate !== "string" || !isValidDate(paymentDate)) {
            return { message: "payment date is required when payroll is marked Paid" };
        }
        return { status: "Paid", paymentDate };
    }
    return { status: status, paymentDate: null };
};
const getNotes = (value) => {
    return typeof value === "string" && value.trim() ? value.trim() : null;
};
const getCreateInput = (body) => {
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
            allowances: allowancesResult.amount,
            deductions: deductionsResult.amount,
            notes: getNotes(body.notes),
            status: statusResult.status,
            payment_date: statusResult.paymentDate,
        },
    };
};
const getUpdateInput = (body) => {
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
            allowances: allowancesResult.amount,
            deductions: deductionsResult.amount,
            notes: getNotes(body.notes),
            status: statusResult.status,
            payment_date: statusResult.paymentDate,
        },
    };
};
const getFilters = (query) => {
    const getValue = (name) => {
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
    if (status && !payrollStatuses.includes(status)) {
        return { message: "invalid payroll status filter" };
    }
    return {
        filters: {
            payroll_month: normalizedMonth,
            employee_id: normalizedEmployeeId,
            status: status,
        },
    };
};
const handleDatabaseError = (error, res) => {
    if (isDatabaseError(error)) {
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Payroll already exists for this employee and month",
            });
        }
        if (error.code === "23503") {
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
const getLinkedEmployee = async (req, res) => {
    if (!req.user) {
        res.status(401).json({ success: false, message: "Authentication token required" });
        return null;
    }
    const result = await (0, payrollModel_1.findEmployeeByUserId)(req.user.userId);
    if (result.rows.length === 0) {
        res.status(404).json({
            success: false,
            message: "No employee profile is linked to this user account",
        });
        return null;
    }
    return result.rows[0];
};
const listPayroll = async (req, res) => {
    const { filters, message } = getFilters(req.query);
    if (!filters) {
        return res.status(400).json({ success: false, message });
    }
    try {
        const result = await (0, payrollModel_1.listPayroll)(filters);
        return res.json({ success: true, payroll: result.rows });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.listPayroll = listPayroll;
const getPayroll = async (req, res) => {
    const payrollId = getPayrollId(req.params.id);
    if (!payrollId) {
        return res.status(400).json({ success: false, message: "Invalid payroll id" });
    }
    try {
        const result = await (0, payrollModel_1.getPayrollById)(payrollId);
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: "Payroll record not found" });
        }
        return res.json({ success: true, payroll: result.rows[0] });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.getPayroll = getPayroll;
const getPayrollCalculation = async (req, res) => {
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
        const result = await (0, payrollModel_1.calculatePayroll)(employeeId, payrollMonth, allowancesResult.amount, deductionsResult.amount);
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
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.getPayrollCalculation = getPayrollCalculation;
const createPayroll = async (req, res) => {
    const { input, message } = getCreateInput(req.body);
    if (!input) {
        return res.status(400).json({ success: false, message });
    }
    try {
        const calculationResult = await (0, payrollModel_1.calculatePayroll)(input.employee_id, input.payroll_month, input.allowances, input.deductions);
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
        const created = await (0, payrollModel_1.createPayroll)(calculation, input);
        const payroll = await (0, payrollModel_1.getPayrollById)(created.rows[0].id);
        return res.status(201).json({
            success: true,
            message: "Payroll generated successfully",
            payroll: payroll.rows[0],
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.createPayroll = createPayroll;
const updatePayroll = async (req, res) => {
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
        const existing = await (0, payrollModel_1.getPayrollById)(payrollId);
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
            const result = await (0, payrollModel_1.updatePayroll)(payrollId, input);
            if (result.rows.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: "Unable to mark payroll as Paid",
                });
            }
            const payroll = await (0, payrollModel_1.getPayrollById)(payrollId);
            return res.json({
                success: true,
                message: "Payroll marked as Paid successfully",
                payroll: payroll.rows[0],
            });
        }
        // Draft payroll can be edited normally.
        if (existingStatus === "Draft") {
            const result = await (0, payrollModel_1.updatePayroll)(payrollId, input);
            if (result.rows.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: "Deductions cannot make net salary negative",
                });
            }
            const payroll = await (0, payrollModel_1.getPayrollById)(payrollId);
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
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.updatePayroll = updatePayroll;
const deletePayroll = async (req, res) => {
    const payrollId = getPayrollId(req.params.id);
    if (!payrollId) {
        return res.status(400).json({ success: false, message: "Invalid payroll id" });
    }
    try {
        const existing = await (0, payrollModel_1.getPayrollById)(payrollId);
        if (existing.rows.length === 0) {
            return res.status(404).json({ success: false, message: "Payroll record not found" });
        }
        if (existing.rows[0].status !== "Draft") {
            return res.status(400).json({
                success: false,
                message: "Only Draft payroll records can be deleted",
            });
        }
        await (0, payrollModel_1.deletePayroll)(payrollId);
        return res.json({ success: true, message: "Payroll deleted successfully" });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.deletePayroll = deletePayroll;
const getPayrollSummary = async (req, res) => {
    const { filters, message } = getFilters(req.query);
    if (!filters) {
        return res.status(400).json({ success: false, message });
    }
    try {
        const result = await (0, payrollModel_1.getPayrollSummary)(filters);
        return res.json({ success: true, summary: result.rows[0] });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.getPayrollSummary = getPayrollSummary;
const getMyPayroll = async (req, res) => {
    try {
        const employee = await getLinkedEmployee(req, res);
        if (!employee) {
            return;
        }
        const result = await (0, payrollModel_1.getPayrollForEmployee)(employee.id);
        return res.json({ success: true, employee, payroll: result.rows });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.getMyPayroll = getMyPayroll;
const getPayrollEmployees = async (_req, res) => {
    try {
        const result = await (0, payrollModel_1.listPayrollEmployees)();
        return res.json({ success: true, employees: result.rows });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.getPayrollEmployees = getPayrollEmployees;
