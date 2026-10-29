
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  UsersRound,
  UserCog,
  UserRound,
  ShieldCheck,
  CalendarCheck,
  CircleDollarSign,
  ChartNoAxesCombined,
  Info,
  Check,
} from "lucide-react";

type UserRole = "Admin" | "Manager" | "Employee";

const roles = [
  {
    name: "Admin" as UserRole,
    description: "Full access to all modules and settings.",
    icon: UserCog,
  },
  {
    name: "Manager" as UserRole,
    description: "Manage team, track progress and operations.",
    icon: UserRound,
  },
  {
    name: "Employee" as UserRole,
    description: "Access your tasks, attendance and profile.",
    icon: UserRound,
  },
];

const features = [
  { label: "EMPLOYEE\nMANAGEMENT", icon: UsersRound },
  { label: "ATTENDANCE\nTRACKING", icon: CalendarCheck },
  { label: "PAYROLL\nMANAGEMENT", icon: CircleDollarSign },
  { label: "REPORTS &\nANALYTICS", icon: ChartNoAxesCombined },
  { label: "SECURE &\nRELIABLE", icon: ShieldCheck },
];

export default function RoleSelectionPage() {
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] =
    useState<UserRole | null>(null);

  const handleContinue = () => {
    if (!selectedRole) return;

    sessionStorage.setItem("selectedRole", selectedRole);

    navigate(`/login?role=${selectedRole}`);
  };

  const handleOtherRoleLogin = () => {
    sessionStorage.removeItem("selectedRole");
    navigate("/login?direct=true");
  };

  return (
    <main className="flex min-h-screen bg-[#050c18] text-white">
      {/* LEFT BRANDING PANEL */}
      <section className="relative hidden min-h-screen w-1/2 flex-col justify-center overflow-hidden border-r border-[#d6a747]/20 bg-[#071426] px-10 py-12 lg:flex xl:px-16">
        {/* Decorative background */}
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_35%,rgba(22,65,112,0.4),transparent_60%),linear-gradient(145deg,#08172b,#030914)]" />

        <div className="pointer-events-none absolute -left-20 top-28 h-96 w-64 -skew-y-12 border border-slate-700/40 bg-linear-to-br from-slate-800/30 to-transparent" />
        <div className="pointer-events-none absolute -right-20 top-16 h-470px w-64 -skew-y-12 border border-slate-700/40 bg-linear-to-br from-slate-800/40 to-transparent" />

        <div className="relative z-10 mx-auto w-full max-w-2xl">
          <div className="mb-20 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border-2 border-[#e8bd62] text-2xl font-bold text-[#f4cb70]">
              E
            </div>

            <div className="text-2xl tracking-wide">
              ENTERPRISE
              <span className="font-semibold text-[#efc66c]">
                HUB
              </span>
            </div>
          </div>

          <p className="mb-4 text-xs font-semibold uppercase tracking-[0.35em] text-[#efc66c]">
            Manage. Empower. Grow Together.
          </p>

          <h1 className="max-w-xl text-4xl font-bold leading-tight tracking-tight xl:text-6xl">
            Streamline Your Business{" "}
            <span className="text-[#efc66c]">
              Operations
            </span>
          </h1>

          <p className="mt-6 max-w-xl text-base leading-7 text-slate-300 xl:text-lg">
            One powerful platform to manage your employees,
            attendance, payroll, sales, inventory and more —
            all in one place.
          </p>

          <div className="mt-12 grid grid-cols-3 gap-x-4 gap-y-8 xl:grid-cols-5">
            {features.map(({ label, icon: Icon }) => (
              <div
                key={label}
                className="flex flex-col items-center text-center"
              >
                <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-xl border border-[#d8aa4c]/40 bg-[#d8aa4c]/5 text-[#efc66c]">
                  <Icon size={27} strokeWidth={1.7} />
                </div>

                <p className="whitespace-pre-line text-[10px] font-semibold leading-4 tracking-wide text-slate-300 xl:text-xs">
                  {label}
                </p>
              </div>
            ))}
          </div>

          <div className="mt-14 flex items-center gap-3">
            <div className="h-px flex-1 bg-linear-to-br from-transparent via-[#d8aa4c] to-[#d8aa4c]" />
            <span className="h-2 w-2 rounded-full bg-[#efc66c]" />
            <div className="h-px flex-1 bg-linear-to-bl from-transparent via-[#d8aa4c] to-[#d8aa4c]" />
          </div>

          <p className="mt-5 text-center text-xs font-semibold tracking-[0.25em] text-[#efc66c] xl:text-sm">
            ONE PLATFORM. COMPLETE SOLUTION.
          </p>
        </div>
      </section>

      {/* RIGHT ROLE SELECTION PANEL */}
      <section className="flex min-h-screen w-full items-center justify-center bg-[radial-gradient(ellipse_at_top_right,rgba(26,38,65,0.35),transparent_55%),#080d18] px-5 py-10 sm:px-8 lg:w-1/2">
        <div className="w-full max-w-3xl">
          <div className="mb-10 text-center">
            <p className="mb-10 text-sm font-semibold tracking-widest text-[#efc66c] lg:hidden">
              ENTERPRISEHUB
            </p>

            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-full border border-[#d8aa4c]/60 bg-[#d8aa4c]/10 text-[#efc66c]">
              <UsersRound size={31} />
            </div>

            <h2 className="text-3xl font-bold sm:text-4xl">
              Who are <span className="text-[#efc66c]">you?</span>
            </h2>

            <p className="mt-3 text-sm text-slate-400 sm:text-base">
              Select your role to continue.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {roles.map(({ name, description, icon: Icon }) => {
              const isSelected = selectedRole === name;

              return (
                <button
                  key={name}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setSelectedRole(name)}
                  className={`group flex min-h-56 flex-col items-center rounded-2xl border p-5 text-center transition-all duration-200 sm:px-3 sm:py-7 ${
                    isSelected
                      ? "border-[#efc66c] bg-linear-to-br from-[#d8aa4c]/15 to-[#d8aa4c]/5 shadow-[0_0_24px_rgba(239,198,108,0.12)]"
                      : "border-slate-700/80 bg-slate-900/40 hover:border-[#d8aa4c]/60 hover:bg-slate-800/50"
                  }`}
                >
                  <Icon
                    size={37}
                    strokeWidth={1.7}
                    className={`mb-4 ${
                      isSelected
                        ? "text-[#efc66c]"
                        : "text-slate-400 group-hover:text-[#efc66c]"
                    }`}
                  />

                  <span className="text-lg font-semibold">
                    {name}
                  </span>

                  <span className="mt-3 text-sm leading-5 text-slate-400">
                    {description}
                  </span>

                  <span
                    className={`mt-5 flex h-7 w-7 items-center justify-center rounded-full border ${
                      isSelected
                        ? "border-[#efc66c] bg-[#efc66c] text-[#111827]"
                        : "border-slate-600 text-transparent"
                    }`}
                  >
                    {isSelected && <Check size={17} />}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-7 flex items-start gap-3 rounded-xl border border-slate-700/80 bg-slate-900/50 p-4">
            <Info
              size={21}
              className="mt-0.5 shrink-0 text-slate-300"
            />
            <p className="text-sm leading-6 text-slate-400">
              Your selected role will be checked against your
              account permissions.
            </p>
          </div>

          <button
            type="button"
            onClick={handleContinue}
            disabled={!selectedRole}
            className="mt-6 flex w-full items-center justify-center gap-2 rounded-xl bg-linear-to-br from-[#d8aa4c] to-[#f3d58b] px-5 py-4 font-bold text-[#101827] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Continue to Login
            <ArrowRight size={19} />
          </button>

          <button
            type="button"
            onClick={handleOtherRoleLogin}
            className="mt-4 w-full text-center text-sm text-slate-400 transition hover:text-[#efc66c]"
          >
            Sign in with another EnterpriseHub role
          </button>

          <p className="mt-5 text-center text-xs text-slate-500">
            Secure access to your EnterpriseHub workspace.
          </p>
        </div>
      </section>
    </main>
  );
}
