import { Response, NextFunction } from "express";
import { AuthRequest } from "./auth";
import { EmployeeModel, UserModel } from "../schemas";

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

  const user = await UserModel.findById(req.user.userId)
    .populate("role_id", "name")
    .lean<any>();

  if (!user || !user.role_id) {
    return null;
  }

  const employee = await EmployeeModel.findOne({ user_id: user._id })
    .select("department")
    .lean();

  return {
    role: user.role_id.name,
    department: employee?.department ?? null,
  };
};

export const authorizePayrollManagement = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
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
  next: NextFunction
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
  next: NextFunction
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
