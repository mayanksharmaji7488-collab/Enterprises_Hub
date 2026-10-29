import {
  Bell,
  Search,
} from "lucide-react";

import { useState } from "react";

interface NavbarProps {
  sidebarCollapsed: boolean;
}

export default function Navbar({
  sidebarCollapsed,
}: NavbarProps) {
  const [profileOpen, setProfileOpen] = useState(false);

  return (
    <header
      className={`
        fixed
        right-0
        top-0
        z-30
        h-20
        border-b
        border-slate-800
        bg-slate-950/95
        backdrop-blur
        transition-all
        duration-300
        ${sidebarCollapsed ? "left-20" : "left-64"}
      `}
    >
      <div className="flex h-full items-center justify-between px-6">
        {/* Search */}
        <div className="relative w-full max-w-md">
          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500"
          />

          <input
            type="text"
            placeholder="Search anything..."
            className="
              w-full rounded-xl border border-slate-800
              bg-slate-900 py-2.5 pl-10 pr-4
              text-sm text-white outline-none
              placeholder:text-slate-600
              focus:border-blue-600
            "
          />
        </div>

        {/* Right Section */}
        <div className="ml-6 flex items-center gap-4">
          {/* Notifications */}
          <button
            type="button"
            aria-label="Notifications"
            className="
              relative rounded-xl p-2.5
              text-slate-400 transition
              hover:bg-slate-800 hover:text-white
            "
          >
            <Bell size={20} />

            <span
              className="
                absolute right-2 top-2 h-2 w-2
                rounded-full bg-blue-500
              "
            />
          </button>

          {/* Profile */}
          <div className="relative">
            <button
              type="button"
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen(!profileOpen)}
              className="
                flex items-center gap-3 rounded-xl
                px-2 py-1.5 transition hover:bg-slate-800
              "
            >
              <div
                className="
                  flex h-9 w-9 items-center justify-center
                  rounded-full bg-blue-600
                  text-sm font-semibold text-white
                "
              >
                A
              </div>

              <div className="hidden text-left md:block">
                <p className="text-sm font-medium text-white">
                  Admin User
                </p>

                <p className="text-xs text-slate-500">
                  Administrator
                </p>
              </div>
            </button>

            {/* Profile Dropdown - Logout removed */}
            {profileOpen && (
              <div
                className="
                  absolute right-0 top-full mt-2 w-48
                  rounded-xl border border-slate-800
                  bg-slate-900 p-3 text-sm
                  text-slate-400 shadow-xl
                "
              >
                Signed in to EnterpriseHub
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}