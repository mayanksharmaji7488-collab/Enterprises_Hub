import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  BarChart3,
  Boxes,
  CalendarCheck,
  FileText,
  LayoutDashboard,
  Moon,
  Plus,
  Search,
  Settings,
  ShoppingCart,
  Sun,
  Users,
  WalletCards,
  X,
  type LucideIcon,
} from "lucide-react";
import { useTheme } from "../ThemeProvider";

interface CommandItem {
  id: string;
  title: string;
  category: "Navigation" | "Quick Action" | "Appearance";
  icon: LucideIcon;
  action: () => void;
  shortcut?: string;
  keywords?: string[];
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function CommandPalette({ isOpen, onClose }: CommandPaletteProps) {
  const navigate = useNavigate();
  const { mode, setMode } = useTheme();
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);

  const commandItems: CommandItem[] = useMemo(
    () => [
      // Navigation
      {
        id: "nav-dashboard",
        title: "Go to Dashboard",
        category: "Navigation",
        icon: LayoutDashboard,
        action: () => navigate("/dashboard"),
        keywords: ["home", "overview", "metrics"],
      },
      {
        id: "nav-employees",
        title: "Go to Employees",
        category: "Navigation",
        icon: Users,
        action: () => navigate("/employees"),
        keywords: ["staff", "team", "people", "directory"],
      },
      {
        id: "nav-attendance",
        title: "Go to Attendance",
        category: "Navigation",
        icon: CalendarCheck,
        action: () => navigate("/attendance"),
        keywords: ["clock in", "check in", "present", "absent", "leave"],
      },
      {
        id: "nav-payroll",
        title: "Go to Payroll",
        category: "Navigation",
        icon: WalletCards,
        action: () => navigate("/payroll"),
        keywords: ["salary", "payslip", "wages", "compensation"],
      },
      {
        id: "nav-sales",
        title: "Go to Sales & Billing",
        category: "Navigation",
        icon: ShoppingCart,
        action: () => navigate("/sales"),
        keywords: ["invoices", "customers", "products", "billing"],
      },
      {
        id: "nav-inventory",
        title: "Go to Inventory",
        category: "Navigation",
        icon: Boxes,
        action: () => navigate("/inventory"),
        keywords: ["stock", "items", "warehouse", "suppliers"],
      },
      {
        id: "nav-analytics",
        title: "Go to Analytics",
        category: "Navigation",
        icon: BarChart3,
        action: () => navigate("/analytics"),
        keywords: ["charts", "stats", "performance", "trends"],
      },
      {
        id: "nav-reports",
        title: "Go to Reports",
        category: "Navigation",
        icon: FileText,
        action: () => navigate("/reports"),
        keywords: ["export", "csv", "pdf", "financials"],
      },
      {
        id: "nav-settings",
        title: "Go to Settings",
        category: "Navigation",
        icon: Settings,
        action: () => navigate("/settings"),
        keywords: ["preferences", "profile", "password", "theme"],
      },

      // Quick Actions
      {
        id: "action-new-invoice",
        title: "Create New Invoice",
        category: "Quick Action",
        icon: Plus,
        action: () => navigate("/sales"),
        shortcut: "N I",
        keywords: ["bill", "sale", "order"],
      },
      {
        id: "action-add-employee",
        title: "Add New Employee",
        category: "Quick Action",
        icon: Plus,
        action: () => navigate("/employees"),
        shortcut: "N E",
        keywords: ["hire", "staff", "recruit"],
      },
      {
        id: "action-stock-in",
        title: "Record Stock Movement",
        category: "Quick Action",
        icon: Plus,
        action: () => navigate("/inventory"),
        keywords: ["incoming", "adjustment", "stock"],
      },

      // Appearance
      {
        id: "theme-toggle",
        title: mode === "dark" ? "Switch to Light Theme" : "Switch to Dark Theme",
        category: "Appearance",
        icon: mode === "dark" ? Sun : Moon,
        action: () => setMode(mode === "dark" ? "light" : "dark"),
        shortcut: "T",
        keywords: ["mode", "light", "dark", "color"],
      },
    ],
    [mode, navigate, setMode]
  );

  const filteredItems = useMemo(() => {
    if (!query.trim()) return commandItems;
    const lower = query.toLowerCase().trim();
    return commandItems.filter(
      (item) =>
        item.title.toLowerCase().includes(lower) ||
        item.category.toLowerCase().includes(lower) ||
        item.keywords?.some((k) => k.toLowerCase().includes(lower))
    );
  }, [commandItems, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query]);

  // Handle ESC and Arrow navigation
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev < filteredItems.length - 1 ? prev + 1 : 0
        );
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) =>
          prev > 0 ? prev - 1 : filteredItems.length - 1
        );
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (filteredItems[selectedIndex]) {
          filteredItems[selectedIndex].action();
          onClose();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, filteredItems, selectedIndex, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command search palette"
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 sm:pt-28"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Palette Container */}
      <div className="relative w-full max-w-xl rounded-2xl border border-slate-700/80 bg-slate-900 shadow-2xl shadow-black/80 overflow-hidden ring-1 ring-white/10 z-10 animate-in fade-in zoom-in-95 duration-150">
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 border-b border-slate-800 px-4 py-3.5">
          <Search size={18} className="text-slate-400 shrink-0" />
          <input
            autoFocus
            type="text"
            placeholder="Search commands, pages, or actions..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-500 outline-none"
          />
          {query ? (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="text-slate-400 hover:text-white p-1 rounded-md"
            >
              <X size={15} />
            </button>
          ) : (
            <kbd className="hidden sm:inline-block rounded-md border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-mono text-slate-400">
              ESC
            </kbd>
          )}
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2">
          {filteredItems.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-500">
              No results found for "{query}"
            </div>
          ) : (
            <div className="space-y-1">
              {filteredItems.map((item, index) => {
                const Icon = item.icon;
                const isSelected = index === selectedIndex;

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      item.action();
                      onClose();
                    }}
                    onMouseEnter={() => setSelectedIndex(index)}
                    className={`
                      w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left text-sm transition-all
                      ${
                        isSelected
                          ? "bg-blue-600 text-white font-medium"
                          : "text-slate-300 hover:bg-slate-800/80"
                      }
                    `}
                  >
                    <div className="flex items-center gap-3 truncate">
                      <div
                        className={`p-1.5 rounded-lg shrink-0 ${
                          isSelected
                            ? "bg-white/20 text-white"
                            : "bg-slate-800 text-slate-400"
                        }`}
                      >
                        <Icon size={16} />
                      </div>
                      <span className="truncate">{item.title}</span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[11px] px-2 py-0.5 rounded-md ${
                          isSelected
                            ? "bg-white/20 text-white"
                            : "bg-slate-800 text-slate-500"
                        }`}
                      >
                        {item.category}
                      </span>
                      {item.shortcut && (
                        <kbd
                          className={`font-mono text-[10px] px-1.5 py-0.5 rounded ${
                            isSelected
                              ? "bg-white/25 text-white"
                              : "border border-slate-700 bg-slate-800 text-slate-400"
                          }`}
                        >
                          {item.shortcut}
                        </kbd>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Navigation Hints */}
        <div className="border-t border-slate-800/80 bg-slate-950/60 px-4 py-2.5 flex items-center justify-between text-xs text-slate-500">
          <div className="flex items-center gap-4">
            <span className="flex items-center gap-1">
              <kbd className="font-mono bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 text-[10px]">↑</kbd>
              <kbd className="font-mono bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 text-[10px]">↓</kbd>
              <span className="ml-1">Navigate</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="font-mono bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 text-[10px]">↵</kbd>
              <span className="ml-1">Select</span>
            </span>
          </div>
          <span className="font-medium text-slate-400">EnterpriseHub Command</span>
        </div>
      </div>
    </div>
  );
}
