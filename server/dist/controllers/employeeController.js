"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.removeEmployee = exports.changeEmployeeRole = exports.editEmployee = exports.createExistingEmployeeAccount = exports.addEmployee = exports.getEmployee = exports.addDepartment = exports.listDepartments = exports.listEmployees = void 0;
const bcrypt_1 = __importDefault(require("bcrypt"));
const employeeModel_1 = require("../models/employeeModel");
const requiredFields = [
    "employee_code",
    "first_name",
    "last_name",
    "email",
    "phone",
    "department",
    "position",
    "joining_date",
    "salary",
    "status",
];
const accountCreationRequiredFields = [
    "first_name",
    "last_name",
    "phone",
    "department",
    "position",
    "joining_date",
    "salary",
    "status",
];
const isDatabaseError = (error) => {
    return typeof error === "object" && error !== null && "code" in error;
};
const getEmployeeInput = (body) => {
    for (const field of requiredFields) {
        if (body[field] === undefined || body[field] === null || body[field] === "") {
            return { message: `${field.replace("_", " ")} is required` };
        }
    }
    const userId = body.user_id;
    const normalizedUserId = userId === undefined || userId === null || userId === ""
        ? null
        : Number(userId);
    const salary = Number(body.salary);
    const status = String(body.status);
    const joiningDate = String(body.joining_date);
    if (normalizedUserId !== null &&
        (!Number.isInteger(normalizedUserId) || normalizedUserId <= 0)) {
        return { message: "user id must be a positive integer" };
    }
    if (!Number.isFinite(salary) || salary < 0) {
        return { message: "salary must be a non-negative number" };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(joiningDate) ||
        Number.isNaN(Date.parse(joiningDate))) {
        return { message: "joining date must be a valid date in YYYY-MM-DD format" };
    }
    if (status !== "Active" && status !== "Inactive") {
        return { message: "status must be Active or Inactive" };
    }
    return {
        employee: {
            user_id: normalizedUserId,
            employee_code: String(body.employee_code).trim(),
            first_name: String(body.first_name).trim(),
            last_name: String(body.last_name).trim(),
            email: String(body.email).trim(),
            phone: String(body.phone).trim(),
            department: String(body.department).trim(),
            position: String(body.position).trim(),
            joining_date: joiningDate,
            salary,
            status,
        },
    };
};
const getProvisionedEmployeeInput = (body) => {
    for (const field of accountCreationRequiredFields) {
        if (body[field] === undefined || body[field] === null || body[field] === "") {
            return { message: `${field.replace("_", " ")} is required` };
        }
    }
    const role = body.role;
    if (role !== "Employee" && role !== "Manager") {
        return { message: "role must be Employee or Manager" };
    }
    const temporaryPassword = body.temporary_password;
    if (typeof temporaryPassword !== "string" ||
        temporaryPassword.length < 12 ||
        !/[a-z]/.test(temporaryPassword) ||
        !/[A-Z]/.test(temporaryPassword) ||
        !/\d/.test(temporaryPassword)) {
        return {
            message: "Temporary password must be at least 12 characters and include uppercase, lowercase, and a number",
        };
    }
    const salary = Number(body.salary);
    const status = String(body.status);
    const joiningDate = String(body.joining_date);
    if (!Number.isFinite(salary) || salary < 0) {
        return { message: "salary must be a non-negative number" };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(joiningDate) ||
        Number.isNaN(Date.parse(joiningDate))) {
        return { message: "joining date must be a valid date in YYYY-MM-DD format" };
    }
    if (status !== "Active" && status !== "Inactive") {
        return { message: "status must be Active or Inactive" };
    }
    return {
        employee: {
            first_name: String(body.first_name).trim(),
            last_name: String(body.last_name).trim(),
            phone: String(body.phone).trim(),
            department: String(body.department).trim(),
            position: String(body.position).trim(),
            joining_date: joiningDate,
            salary,
            status,
        },
        role,
        temporaryPassword,
    };
};
const getEmployeeId = (id) => {
    if (typeof id !== "string") {
        return null;
    }
    const employeeId = Number(id);
    return Number.isInteger(employeeId) && employeeId > 0
        ? employeeId
        : null;
};
const handleDatabaseError = (error, res) => {
    if (isDatabaseError(error)) {
        if (error.code === "23505") {
            return res.status(409).json({
                success: false,
                message: "Employee code, email, or user account is already in use",
            });
        }
        if (error.code === "23503") {
            return res.status(400).json({
                success: false,
                message: "The selected user account does not exist",
            });
        }
    }
    console.error("Employee database error:", error);
    return res.status(500).json({
        success: false,
        message: "Server error",
    });
};
const deletionDependencyMessage = (dependencies) => {
    const records = [];
    if (dependencies.has_attendance_records) {
        records.push("attendance records");
    }
    if (dependencies.has_payroll_records) {
        records.push("payroll records");
    }
    return `This employee cannot be deleted because ${records.join(" and ")} are linked to this employee. Mark the employee as Inactive instead.`;
};
const handleEmployeeDeletionError = (error, res) => {
    if (isDatabaseError(error) && error.code === "23503") {
        return res.status(409).json({
            success: false,
            message: "This employee cannot be deleted because historical records are linked to this employee. Mark the employee as Inactive instead.",
        });
    }
    return handleDatabaseError(error, res);
};
const listEmployees = async (_req, res) => {
    try {
        const result = await (0, employeeModel_1.getEmployees)();
        return res.json({
            success: true,
            employees: result.rows,
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.listEmployees = listEmployees;
const listDepartments = async (_req, res) => {
    try {
        const result = await (0, employeeModel_1.getDepartments)();
        return res.json({ success: true, departments: result.rows });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.listDepartments = listDepartments;
const addDepartment = async (req, res) => {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    if (!name) {
        return res.status(400).json({ success: false, message: "Department name is required" });
    }
    if (name.length > 100) {
        return res.status(400).json({ success: false, message: "Department name must be 100 characters or fewer" });
    }
    try {
        const result = await (0, employeeModel_1.createDepartment)(name);
        return res.status(201).json({
            success: true,
            message: "Department created successfully",
            department: result.rows[0],
        });
    }
    catch (error) {
        if (isDatabaseError(error) && error.code === "23505") {
            return res.status(409).json({ success: false, message: "A department with this name already exists" });
        }
        return handleDatabaseError(error, res);
    }
};
exports.addDepartment = addDepartment;
const getEmployee = async (req, res) => {
    const employeeId = getEmployeeId(req.params.id);
    if (!employeeId) {
        return res.status(400).json({
            success: false,
            message: "Invalid employee id",
        });
    }
    try {
        const result = await (0, employeeModel_1.getEmployeeById)(employeeId);
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Employee not found",
            });
        }
        return res.json({
            success: true,
            employee: result.rows[0],
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.getEmployee = getEmployee;
const addEmployee = async (req, res) => {
    const { employee, role, temporaryPassword, message } = getProvisionedEmployeeInput(req.body);
    if (!employee || !role || !temporaryPassword) {
        return res.status(400).json({ success: false, message });
    }
    try {
        const passwordHash = await bcrypt_1.default.hash(temporaryPassword, 10);
        const result = await (0, employeeModel_1.createProvisionedEmployee)({
            ...employee,
            role,
            password_hash: passwordHash,
        });
        return res.status(201).json({
            success: true,
            message: "Employee account created successfully",
            employee: result.employee,
            account: result.account,
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.addEmployee = addEmployee;
const createExistingEmployeeAccount = async (req, res) => {
    const employeeId = getEmployeeId(req.params.id);
    const role = req.body.role;
    const temporaryPassword = req.body.temporary_password;
    if (!employeeId) {
        return res.status(400).json({
            success: false,
            message: "Invalid employee id",
        });
    }
    if (role !== "Employee" && role !== "Manager") {
        return res.status(400).json({
            success: false,
            message: "Role must be Employee or Manager",
        });
    }
    if (typeof temporaryPassword !== "string" ||
        temporaryPassword.length < 12 ||
        !/[a-z]/.test(temporaryPassword) ||
        !/[A-Z]/.test(temporaryPassword) ||
        !/\d/.test(temporaryPassword)) {
        return res.status(400).json({
            success: false,
            message: "Temporary password must be at least 12 characters and include uppercase, lowercase, and a number",
        });
    }
    try {
        const passwordHash = await bcrypt_1.default.hash(temporaryPassword, 10);
        const result = await (0, employeeModel_1.createAccountForExistingEmployee)(employeeId, role, passwordHash);
        return res.status(201).json({
            success: true,
            message: "Login account created and linked successfully",
            employee: result.employee,
            account: result.account,
        });
    }
    catch (error) {
        if (error instanceof Error) {
            const messages = {
                EMPLOYEE_NOT_FOUND: {
                    status: 404,
                    message: "Employee not found",
                },
                EMPLOYEE_ACCOUNT_ALREADY_LINKED: {
                    status: 409,
                    message: "This employee already has a linked login account",
                },
                ROLE_NOT_FOUND: {
                    status: 400,
                    message: "The selected role does not exist",
                },
                EMPLOYEE_EMAIL_MISSING: {
                    status: 400,
                    message: "Employee email is missing",
                },
                LOGIN_EMAIL_ALREADY_EXISTS: {
                    status: 409,
                    message: "This email already belongs to another login account",
                },
                EMPLOYEE_ACCOUNT_LINK_FAILED: {
                    status: 409,
                    message: "Could not link the login account to this employee",
                },
            };
            const knownError = messages[error.message];
            if (knownError) {
                return res.status(knownError.status).json({
                    success: false,
                    message: knownError.message,
                });
            }
        }
        console.error("Existing employee account error:", error);
        return res.status(500).json({
            success: false,
            message: "Server error while creating employee login account",
        });
    }
};
exports.createExistingEmployeeAccount = createExistingEmployeeAccount;
const editEmployee = async (req, res) => {
    const employeeId = getEmployeeId(req.params.id);
    const { employee, message } = getEmployeeInput(req.body);
    if (!employeeId) {
        return res.status(400).json({
            success: false,
            message: "Invalid employee id",
        });
    }
    if (!employee) {
        return res.status(400).json({ success: false, message });
    }
    try {
        const result = await (0, employeeModel_1.updateEmployee)(employeeId, employee);
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Employee not found",
            });
        }
        return res.json({
            success: true,
            message: "Employee updated successfully",
            employee: result.rows[0],
        });
    }
    catch (error) {
        return handleDatabaseError(error, res);
    }
};
exports.editEmployee = editEmployee;
const changeEmployeeRole = async (req, res) => {
    const employeeId = getEmployeeId(req.params.id);
    const role = req.body.role;
    if (!employeeId) {
        return res.status(400).json({ success: false, message: "Invalid employee id" });
    }
    if (role !== "Employee" && role !== "Manager") {
        return res.status(400).json({
            success: false,
            message: "Role must be Employee or Manager",
        });
    }
    try {
        const current = await (0, employeeModel_1.getEmployeeById)(employeeId);
        const employee = current.rows[0];
        if (!employee) {
            return res.status(404).json({ success: false, message: "Employee not found" });
        }
        if (employee.user_id === req.user?.userId) {
            return res.status(403).json({
                success: false,
                message: "You cannot change your own role.",
            });
        }
        const result = await (0, employeeModel_1.updateEmployeeAccountRole)(employeeId, role);
        return res.json({
            success: true,
            message: "Employee account role updated successfully. The employee must sign in again.",
            employee: result.rows[0],
        });
    }
    catch (error) {
        if (error instanceof Error) {
            const messages = {
                EMPLOYEE_NOT_FOUND: { status: 404, message: "Employee not found" },
                EMPLOYEE_ACCOUNT_NOT_LINKED: {
                    status: 409,
                    message: "This employee does not have a linked login account",
                },
                ROLE_NOT_FOUND: { status: 400, message: "The selected role does not exist" },
            };
            const known = messages[error.message];
            if (known) {
                return res.status(known.status).json({ success: false, message: known.message });
            }
        }
        return handleDatabaseError(error, res);
    }
};
exports.changeEmployeeRole = changeEmployeeRole;
const removeEmployee = async (req, res) => {
    const employeeId = getEmployeeId(req.params.id);
    if (!employeeId) {
        return res.status(400).json({
            success: false,
            message: "Invalid employee id",
        });
    }
    try {
        const dependencyResult = await (0, employeeModel_1.getEmployeeDeletionDependencies)(employeeId);
        const dependencies = dependencyResult.rows[0];
        if (dependencies?.has_attendance_records || dependencies?.has_payroll_records) {
            return res.status(409).json({
                success: false,
                message: deletionDependencyMessage(dependencies),
            });
        }
        const result = await (0, employeeModel_1.deleteEmployee)(employeeId);
        if (result.rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Employee not found",
            });
        }
        return res.json({
            success: true,
            message: "Employee deleted successfully",
        });
    }
    catch (error) {
        return handleEmployeeDeletionError(error, res);
    }
};
exports.removeEmployee = removeEmployee;
