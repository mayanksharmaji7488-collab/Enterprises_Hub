import { Response, NextFunction } from "express";
import pool from "../db";
import { AuthRequest } from "./auth";

const isFinanceDepartment = (department: string | null) =>
  department?.trim().toLowerCase() === "finance";

const deny = (res: Response) =>
  res.status(403).json({
    success: false,
    message: "You do not have permission to access payroll",
  });

const getPayrollUser = async (req: AuthRequest) => {
  if (!req.user) {
    return null;
  }

  const result = await pool.query<{ role: string; department: string | null }>(
    `SELECT roles.name AS role, employees.department
     FROM users
     JOIN roles ON roles.id = users.role_id
     LEFT JOIN employees ON employees.user_id = users.id
     WHERE users.id = $1`,
    [req.user.userId],
  );

  return result.rows[0] || null;
};

export const authorizePayrollManagement = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user = await getPayrollUser(req);

    if (
      user &&
      (user.role === "Admin" ||
        ((user.role === "Manager" || user.role === "Employee") &&
          isFinanceDepartment(user.department)))
    ) {
      return next();
    }

    return deny(res);
  } catch (error) {
    console.error("Payroll authorization error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Authentication is unavailable." });
  }
};

export const authorizeOwnFinancePayroll = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user = await getPayrollUser(req);

    // A personal payroll request is always scoped by the authenticated user
    // in the controller; it never accepts an employee id from the client.
    if (user?.role === "Employee" || user?.role === "Manager") {
      return next();
    }

    return deny(res);
  } catch (error) {
    console.error("Payroll authorization error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Authentication is unavailable." });
  }
};

export const authorizePayrollWrite = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
) => {
  try {
    const user = await getPayrollUser(req);

    if (
      user?.role === "Admin" ||
      ((user?.role === "Manager" || user?.role === "Employee") &&
        isFinanceDepartment(user.department))
    ) {
      return next();
    }

    return deny(res);
  } catch (error) {
    console.error("Payroll authorization error:", error);
    return res
      .status(500)
      .json({ success: false, message: "Authentication is unavailable." });
  }
};
