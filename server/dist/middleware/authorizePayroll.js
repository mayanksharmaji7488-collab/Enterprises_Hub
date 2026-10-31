"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authorizePayrollWrite = exports.authorizeOwnFinancePayroll = exports.authorizePayrollManagement = void 0;
const db_1 = __importDefault(require("../db"));
const isFinanceDepartment = (department) => department?.trim().toLowerCase() === "finance";
const deny = (res) => res.status(403).json({
    success: false,
    message: "You do not have permission to access payroll",
});
const getPayrollUser = async (req) => {
    if (!req.user) {
        return null;
    }
    const result = await db_1.default.query(`SELECT roles.name AS role, employees.department
     FROM users
     JOIN roles ON roles.id = users.role_id
     LEFT JOIN employees ON employees.user_id = users.id
     WHERE users.id = $1`, [req.user.userId]);
    return result.rows[0] || null;
};
const authorizePayrollManagement = async (req, res, next) => {
    try {
        const user = await getPayrollUser(req);
        if (user &&
            (user.role === "Admin" ||
                ((user.role === "Manager" || user.role === "Employee") &&
                    isFinanceDepartment(user.department)))) {
            return next();
        }
        return deny(res);
    }
    catch (error) {
        console.error("Payroll authorization error:", error);
        return res
            .status(500)
            .json({ success: false, message: "Authentication is unavailable." });
    }
};
exports.authorizePayrollManagement = authorizePayrollManagement;
const authorizeOwnFinancePayroll = async (req, res, next) => {
    try {
        const user = await getPayrollUser(req);
        // A personal payroll request is always scoped by the authenticated user
        // in the controller; it never accepts an employee id from the client.
        if (user?.role === "Employee" || user?.role === "Manager") {
            return next();
        }
        return deny(res);
    }
    catch (error) {
        console.error("Payroll authorization error:", error);
        return res
            .status(500)
            .json({ success: false, message: "Authentication is unavailable." });
    }
};
exports.authorizeOwnFinancePayroll = authorizeOwnFinancePayroll;
const authorizePayrollWrite = async (req, res, next) => {
    try {
        const user = await getPayrollUser(req);
        if (user?.role === "Admin" ||
            ((user?.role === "Manager" || user?.role === "Employee") &&
                isFinanceDepartment(user.department))) {
            return next();
        }
        return deny(res);
    }
    catch (error) {
        console.error("Payroll authorization error:", error);
        return res
            .status(500)
            .json({ success: false, message: "Authentication is unavailable." });
    }
};
exports.authorizePayrollWrite = authorizePayrollWrite;
