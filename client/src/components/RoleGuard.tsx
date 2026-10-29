import { Navigate, Outlet } from "react-router-dom";
import { getPermissionsForUser } from "../config/roles";

interface RoleGuardProps {
  permission: string;
}

export default function RoleGuard({ permission }: RoleGuardProps) {
  const userData = localStorage.getItem("user");

  if (!userData) {
    return <Navigate to="/login" replace />;
  }

  try {
    const user = JSON.parse(userData);

    const permissions = getPermissionsForUser(user.role, user.department);

    const normalizedDepartment =
      typeof user.department === "string"
        ? user.department
            .trim()
            .toLowerCase()
            .replace(/\s+department$/, "")
        : "";

    const isAdmin = user.role === "Admin";
    const isSalesDepartment = normalizedDepartment === "sales";
    const isAnalyticsDepartment = normalizedDepartment === "analytics";
    const isFinanceDepartment = normalizedDepartment === "finance";
    const isManagerOrEmployee =
      user.role === "Manager" || user.role === "Employee";

    const canAccessSalesInventory =
      isAdmin || (isSalesDepartment && isManagerOrEmployee);

    const canAccessAnalytics =
      isAdmin || (isAnalyticsDepartment && isManagerOrEmployee);

    const canAccessPayroll =
      isAdmin || (isFinanceDepartment && isManagerOrEmployee);

    if (
      !permissions.includes(permission) ||
      ((permission === "sales" || permission === "inventory") &&
        !canAccessSalesInventory) ||
      (permission === "analytics" && !canAccessAnalytics) ||
      (permission === "payroll" && !canAccessPayroll)
    ) {
      return <Navigate to="/dashboard" replace />;
    }

    return <Outlet />;
  } catch (error) {
    console.error("Invalid user data:", error);
    localStorage.removeItem("user");
    localStorage.removeItem("token");

    return <Navigate to="/login" replace />;
  }
}
