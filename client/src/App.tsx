import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";

import ProtectedRoute from "./components/ProtectedRoute";
import RoleGuard from "./components/RoleGuard";
import { ThemeProvider } from "./components/ThemeProvider";

// Eagerly loaded auth entrypoints for instantaneous first paint
import RoleSelectionPage from "./pages/auth/RoleSelectionPage";
import LoginPage from "./pages/auth/LoginPage";

// Code-split dynamic routes for peak performance
const ChangePasswordPage = lazy(() => import("./pages/auth/ChangePasswordPage"));
const DashboardPage = lazy(() => import("./pages/dashboard/DashboardPage"));
const EmployeesPage = lazy(() => import("./pages/employees/EmployeesPage"));
const AttendancePage = lazy(() => import("./pages/attendance/AttendancePage"));
const PayrollPage = lazy(() => import("./pages/payroll/PayrollPage"));
const SalesPage = lazy(() => import("./pages/sales/SalesPage"));
const InventoryPage = lazy(() => import("./pages/inventory/InventoryPage"));
const AnalyticsPage = lazy(() => import("./pages/analytics/AnalyticsPage"));
const ReportsPage = lazy(() => import("./pages/reports/ReportsPage"));
const SettingsPage = lazy(() => import("./pages/settings/SettingsPage"));

function PageLoader() {
  return (
    <div className="flex min-h-[60vh] w-full flex-col items-center justify-center gap-3">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600/10 border border-blue-500/20 text-blue-400">
        <Loader2 className="animate-spin" size={24} />
      </div>
      <p className="text-xs font-medium text-slate-400 animate-pulse tracking-wide">
        Loading module...
      </p>
    </div>
  );
}

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Suspense fallback={<PageLoader />}>
          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/select-role" element={<RoleSelectionPage />} />

            {/* Protected Routes */}
            <Route element={<ProtectedRoute />}>
              <Route path="/change-password" element={<ChangePasswordPage />} />

              <Route element={<RoleGuard permission="dashboard" />}>
                <Route path="/dashboard" element={<DashboardPage />} />
              </Route>

              <Route element={<RoleGuard permission="employees" />}>
                <Route path="/employees" element={<EmployeesPage />} />
              </Route>

              <Route element={<RoleGuard permission="attendance" />}>
                <Route path="/attendance" element={<AttendancePage />} />
              </Route>

              <Route element={<RoleGuard permission="payroll" />}>
                <Route path="/payroll" element={<PayrollPage />} />
              </Route>

              <Route element={<RoleGuard permission="sales" />}>
                <Route path="/sales" element={<SalesPage />} />
              </Route>

              <Route element={<RoleGuard permission="inventory" />}>
                <Route path="/inventory" element={<InventoryPage />} />
              </Route>

              <Route element={<RoleGuard permission="analytics" />}>
                <Route path="/analytics" element={<AnalyticsPage />} />
              </Route>

              <Route element={<RoleGuard permission="reports" />}>
                <Route path="/reports" element={<ReportsPage />} />
              </Route>

              {/* Personal account settings */}
              <Route element={<RoleGuard permission="settings" />}>
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
            </Route>

            {/* Default Route */}
            <Route path="/" element={<Navigate to="/select-role" replace />} />

            {/* Unknown Routes */}
            <Route path="*" element={<Navigate to="/select-role" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
