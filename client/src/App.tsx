import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import RoleSelectionPage from "./pages/auth/RoleSelectionPage";
import LoginPage from "./pages/auth/LoginPage";
import ChangePasswordPage from "./pages/auth/ChangePasswordPage";
import ProtectedRoute from "./components/ProtectedRoute";
import RoleGuard from "./components/RoleGuard";
import { ThemeProvider } from "./components/ThemeProvider";

import DashboardPage from "./pages/dashboard/DashboardPage";
import EmployeesPage from "./pages/employees/EmployeesPage";
import AttendancePage from "./pages/attendance/AttendancePage";
import PayrollPage from "./pages/payroll/PayrollPage";
import SalesPage from "./pages/sales/SalesPage";
import InventoryPage from "./pages/inventory/InventoryPage";
import AnalyticsPage from "./pages/analytics/AnalyticsPage";
import ReportsPage from "./pages/reports/ReportsPage";
import SettingsPage from "./pages/settings/SettingsPage";

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          {/* Public Route */}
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

            {/* Personal account settings for every authenticated role. */}
            <Route element={<RoleGuard permission="settings" />}>
              <Route path="/settings" element={<SettingsPage />} />
            </Route>
          </Route>

          {/* Default Route */}
          <Route path="/" element={<Navigate to="/select-role" replace />} />

          {/* Unknown Routes */}
          <Route path="*" element={<Navigate to="/select-role" replace />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
