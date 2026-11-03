import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Bell,
  Boxes,
  CalendarCheck,
  CheckCheck,
  DollarSign,
  FileText,
  X,
  type LucideIcon,
} from "lucide-react";

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  unread: boolean;
  type: "warning" | "success" | "info" | "payroll";
  icon: LucideIcon;
  link: string;
}

const defaultNotifications: NotificationItem[] = [
  {
    id: "notif-1",
    title: "Low Stock Alert",
    description: "Several inventory products have dropped below their minimum reorder level.",
    time: "10m ago",
    unread: true,
    type: "warning",
    icon: Boxes,
    link: "/inventory",
  },
  {
    id: "notif-2",
    title: "Sales Invoices Updated",
    description: "New invoice entries and customer payments have been processed.",
    time: "1h ago",
    unread: true,
    type: "success",
    icon: DollarSign,
    link: "/sales",
  },
  {
    id: "notif-3",
    title: "Daily Attendance Recorded",
    description: "Employee check-ins and attendance records for today are compiled.",
    time: "3h ago",
    unread: false,
    type: "info",
    icon: CalendarCheck,
    link: "/attendance",
  },
  {
    id: "notif-4",
    title: "Monthly Payroll Cycle",
    description: "Current month payroll calculations and salary summaries are ready.",
    time: "1d ago",
    unread: false,
    type: "payroll",
    icon: FileText,
    link: "/payroll",
  },
];

export default function NotificationsPopover() {
  const [isOpen, setIsOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>(defaultNotifications);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const popoverRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  const unreadCount = notifications.filter((n) => n.unread).length;

  const filteredNotifications = notifications.filter((n) =>
    filter === "unread" ? n.unread : true
  );

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, unread: false })));
  };

  const markAsRead = (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, unread: false } : n))
    );
  };

  const clearNotification = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  return (
    <div className="relative" ref={popoverRef}>
      {/* Bell Trigger Button */}
      <button
        type="button"
        aria-label="View notifications"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="
          relative rounded-xl p-2.5 text-slate-400 transition-all duration-200
          hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500
        "
      >
        <Bell size={19} />
        {unreadCount > 0 && (
          <span className="absolute right-2 top-2 flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500" />
          </span>
        )}
      </button>

      {/* Popover Card */}
      {isOpen && (
        <div
          className="
            absolute right-0 top-full mt-3 w-80 sm:w-96 rounded-2xl border border-slate-800
            bg-slate-900/95 backdrop-blur-xl shadow-2xl shadow-black/80 z-50 overflow-hidden
            animate-in fade-in slide-in-from-top-2 duration-150 ring-1 ring-white/10
          "
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3.5 bg-slate-950/40">
            <div className="flex items-center gap-2">
              <h4 className="text-sm font-semibold text-white">Notifications</h4>
              {unreadCount > 0 && (
                <span className="rounded-full bg-blue-500/15 px-2 py-0.5 text-[11px] font-medium text-blue-400">
                  {unreadCount} new
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllAsRead}
                  className="text-xs text-slate-400 hover:text-blue-400 transition flex items-center gap-1 font-medium"
                  title="Mark all as read"
                >
                  <CheckCheck size={14} />
                  <span>Mark read</span>
                </button>
              )}
            </div>
          </div>

          {/* Filter Bar */}
          <div className="flex border-b border-slate-800/80 px-3 py-1.5 gap-2 text-xs">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                filter === "all"
                  ? "bg-slate-800 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilter("unread")}
              className={`px-2.5 py-1 rounded-lg font-medium transition ${
                filter === "unread"
                  ? "bg-slate-800 text-white"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {/* Notifications List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/60">
            {filteredNotifications.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                No notifications to display
              </div>
            ) : (
              filteredNotifications.map((notif) => {
                const Icon = notif.icon;
                const typeColors = {
                  warning: "bg-amber-500/10 text-amber-400 border-amber-500/20",
                  success: "bg-emerald-500/10 text-emerald-400 border-emerald-500/20",
                  info: "bg-blue-500/10 text-blue-400 border-blue-500/20",
                  payroll: "bg-purple-500/10 text-purple-400 border-purple-500/20",
                }[notif.type];

                return (
                  <div
                    key={notif.id}
                    onClick={() => {
                      markAsRead(notif.id);
                      setIsOpen(false);
                      navigate(notif.link);
                    }}
                    className={`
                      group relative flex items-start gap-3 p-3.5 transition-colors cursor-pointer text-left
                      ${
                        notif.unread
                          ? "bg-blue-500/5 hover:bg-slate-800/80"
                          : "hover:bg-slate-800/50"
                      }
                    `}
                  >
                    <div
                      className={`h-8 w-8 shrink-0 rounded-xl border flex items-center justify-center ${typeColors}`}
                    >
                      <Icon size={16} />
                    </div>

                    <div className="flex-1 min-w-0 pr-4">
                      <div className="flex items-center justify-between gap-2">
                        <p
                          className={`text-xs truncate ${
                            notif.unread
                              ? "font-semibold text-white"
                              : "font-medium text-slate-300"
                          }`}
                        >
                          {notif.title}
                        </p>
                        <span className="text-[10px] text-slate-500 shrink-0">
                          {notif.time}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
                        {notif.description}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => clearNotification(notif.id, e)}
                      aria-label="Dismiss notification"
                      className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-white p-1 rounded transition"
                    >
                      <X size={13} />
                    </button>
                  </div>
                );
              })
            )}
          </div>

          {/* Footer View All */}
          <div className="border-t border-slate-800 px-4 py-2.5 bg-slate-950/40 text-center">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                navigate("/dashboard");
              }}
              className="text-xs font-medium text-blue-400 hover:text-blue-300 transition"
            >
              View System Overview →
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
