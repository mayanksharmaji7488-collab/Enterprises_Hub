export const ROLES = {
  ADMIN: "Admin",
  MANAGER: "Manager",
  EMPLOYEE: "Employee",
  ANALYTICS: "Analytics",
  CLIENT: "Client",
} as const;

export const ROLE_PERMISSIONS = {
  [ROLES.ADMIN]: [
    "dashboard",
    "employees",
    "attendance",
    "payroll",
    "sales",
    "inventory",
    "analytics",
    "reports",
    "settings",
  ],

  [ROLES.MANAGER]: [
    "dashboard",
    "employees",
    "attendance",
    "payroll",
    "reports",
    "settings",
  ],

  [ROLES.EMPLOYEE]: ["dashboard", "attendance", "payroll", "settings"],

  [ROLES.ANALYTICS]: ["dashboard", "analytics", "reports"],

  [ROLES.CLIENT]: ["dashboard"],
};

function normalizeDepartment(department?: string): string {
  return (department || "")
    .trim()
    .toLowerCase()
    .replace(/\s+department$/, "");
}

export function getPermissionsForUser(
  role: string,
  department?: string,
): string[] {
  const normalizedDepartment = normalizeDepartment(department);

  if (role === ROLES.ADMIN) {
    return ROLE_PERMISSIONS[ROLES.ADMIN];
  }

  if (role === ROLES.MANAGER || role === ROLES.EMPLOYEE) {
    switch (normalizedDepartment) {
      case "finance":
        return ["dashboard", "payroll", "attendance", "settings"];

      case "sales":
        return ["dashboard", "sales", "inventory", "attendance", "settings"];

      case "analytics":
        return ["dashboard", "analytics", "reports", "attendance", "settings"];

      default:
        return role === ROLES.MANAGER
          ? ["dashboard", "employees", "attendance", "payroll", "reports", "settings"]
          : ["dashboard", "attendance", "payroll", "settings"];
    }
  }

  return ROLE_PERMISSIONS[role as keyof typeof ROLE_PERMISSIONS] || [];
}
