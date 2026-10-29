import { useState, type ReactNode } from "react";
import Sidebar from "./Sidebar";
import Navbar from "./Navbar";

interface DashboardLayoutProps {
  children: ReactNode;
}

export default function DashboardLayout({
  children,
}: DashboardLayoutProps) {
  const [sidebarCollapsed, setSidebarCollapsed] =
    useState(false);

  return (
    <div className="min-h-screen bg-slate-900 text-white">

      <Sidebar
        collapsed={sidebarCollapsed}
        onToggle={() =>
          setSidebarCollapsed(!sidebarCollapsed)
        }
      />

      <Navbar
        sidebarCollapsed={sidebarCollapsed}
      />

      <main
        className={`
          min-h-screen
          pt-20
          transition-all
          duration-300
          ${sidebarCollapsed ? "ml-20" : "ml-64"}
        `}
      >
        <div className="p-6">
          {children}
        </div>
      </main>

    </div>
  );
}