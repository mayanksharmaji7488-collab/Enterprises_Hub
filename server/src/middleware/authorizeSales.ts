
import { NextFunction, Response } from "express";
import { AuthRequest } from "./auth";

const isSalesDepartment = (
  department: string | null | undefined
): boolean =>
  department?.trim().toLowerCase().replace(/\s+department$/, "") ===
  "sales";

const deny = (res: Response) =>
  res.status(403).json({
    success: false,
    message: "You do not have permission to perform this sales action",
  });

const hasSalesRole = (
  req: AuthRequest,
  allowedRoles: string[]
): boolean => {
  const role = req.user?.role;

  // Admin retains full access to existing Sales and Inventory routes.
  if (role === "Admin") {
    return true;
  }

  // All other users must have an explicitly permitted role
  // and a trusted Sales department from authentication middleware.
  return (
    !!role &&
    allowedRoles.includes(role) &&
    isSalesDepartment(req.user?.department)
  );
};

const authorizeSales = (...roles: string[]) =>
  (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!hasSalesRole(req, roles)) {
      return deny(res);
    }

    return next();
  };

/** Sales Managers and Employees can access operational sales records. */
export const authorizeSalesOperations = authorizeSales(
  "Manager",
  "Employee"
);

/** Sales Managers can manage catalogue and supplier records. */
export const authorizeSalesManagement = authorizeSales("Manager");

/** Sales Managers and Employees can read the catalogue. */
export const authorizeSalesRead = authorizeSales(
  "Manager",
  "Employee"
);
