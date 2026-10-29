import {
  BarChart3,
  Boxes,
  CalendarCheck,
  ChevronLeft,
  FileText,
  LayoutDashboard,
  LogOut,
  Settings,
  ShoppingCart,
  Users,
  WalletCards,
} from "lucide-react";

import { NavLink, useNavigate } from "react-router-dom";
import { getPermissionsForUser } from "../../config/roles";

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

const menuItems = [
  {
    label: "Dashboard",
    icon: LayoutDashboard,
    path: "/dashboard",
    permission: "dashboard",
  },
  {
    label: "Employees",
    icon: Users,
    path: "/employees",
    permission: "employees",
  },
  {
    label: "Attendance",
    icon: CalendarCheck,
    path: "/attendance",
    permission: "attendance",
  },
  {
    label: "Payroll",
    icon: WalletCards,
    path: "/payroll",
    permission: "payroll",
  },
  {
    label: "Sales & Billing",
    icon: ShoppingCart,
    path: "/sales",
    permission: "sales",
  },
  {
    label: "Inventory",
    icon: Boxes,
    path: "/inventory",
    permission: "inventory",
  },
  {
    label: "Analytics",
    icon: BarChart3,
    path: "/analytics",
    permission: "analytics",
  },
  {
    label: "Reports",
    icon: FileText,
    path: "/reports",
    permission: "reports",
  },
];

export default function Sidebar({
  collapsed,
  onToggle,
}: SidebarProps) {
  const navigate = useNavigate();

  let role = "";
  let department = "";

  try {
    const user = JSON.parse(
      localStorage.getItem("user") || "null"
    );

    role = user?.role || "";
    department = user?.department || "";
  } catch {
    // Route guards handle invalid sessions.
  }

  const permissions = getPermissionsForUser(role, department);

  const visibleMenuItems = menuItems.filter((item) =>
    permissions.includes(item.permission)
  );

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    navigate("/login", { replace: true });
  };

  const navigationClass = (isActive: boolean) => `
    flex w-full items-center gap-3 rounded-xl
    px-3 py-3 text-sm transition
    ${
      isActive
        ? "bg-blue-600/15 text-blue-400"
        : "text-slate-400 hover:bg-slate-800 hover:text-white"
    }
    ${collapsed ? "justify-center" : ""}
  `;

  return (
    <aside
      className={`
        fixed left-0 top-0 z-40 flex h-screen
        flex-col border-r border-slate-800
        bg-slate-950 text-white
        transition-all duration-300
        ${collapsed ? "w-20" : "w-64"}
      `}
    >
      {/* Logo */}
      <div
        className="
          flex h-20 shrink-0 items-center
          border-b border-slate-800 px-5
        "
      >
        {!collapsed && (
          <div>
            <h1 className="text-xl font-bold tracking-tight">
              EnterpriseHub
            </h1>

            <p className="text-xs text-slate-500">
              Business Management
            </p>
          </div>
        )}

        {collapsed && (
          <div
            className="
              mx-auto flex h-9 w-9 items-center
              justify-center rounded-xl
              bg-blue-600 font-bold
            "
          >
            E
          </div>
        )}
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto p-3">
        {visibleMenuItems.map((item) => {
          const Icon = item.icon;

          return (
            <NavLink
              key={item.label}
              to={item.path}
              className={({ isActive }) =>
                navigationClass(isActive)
              }
              title={collapsed ? item.label : undefined}
            >
              <Icon size={19} />

              {!collapsed && <span>{item.label}</span>}
            </NavLink>
          );
        })}
      </nav>

      {/* Bottom Actions */}
      <div className="shrink-0 space-y-1 border-t border-slate-800 p-3">
        {/* Settings */}
        {permissions.includes("settings") && (
          <NavLink
            to="/settings"
            className={({ isActive }) =>
              navigationClass(isActive)
            }
            title={collapsed ? "Settings" : undefined}
          >
            <Settings size={19} />

            {!collapsed && <span>Settings</span>}
          </NavLink>
        )}

        {/* Logout */}
        <button
          type="button"
          onClick={handleLogout}
          className={`
            flex w-full items-center gap-3
            rounded-xl px-3 py-3 text-sm
            text-red-400 transition
            hover:bg-red-500/10 hover:text-red-300
            ${collapsed ? "justify-center" : ""}
          `}
          title={collapsed ? "Logout" : undefined}
        >
          <LogOut size={19} />

          {!collapsed && <span>Logout</span>}
        </button>

        {/* Collapse Sidebar */}
        <button
          type="button"
          onClick={onToggle}
          className={`
            flex w-full items-center gap-3
            rounded-xl px-3 py-3 text-sm
            text-slate-500 transition
            hover:bg-slate-800 hover:text-white
            ${collapsed ? "justify-center" : ""}
          `}
          title={collapsed ? "Expand sidebar" : undefined}
        >
          <ChevronLeft
            size={19}
            className={`transition-transform ${
              collapsed ? "rotate-180" : ""
            }`}
          />

          {!collapsed && <span>Collapse sidebar</span>}
        </button>
      </div>
    </aside>
  );
}