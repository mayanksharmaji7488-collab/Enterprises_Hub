import type { HTMLAttributes, ReactNode } from "react";

export type BadgeVariant =
  | "default"
  | "primary"
  | "success"
  | "warning"
  | "danger"
  | "info"
  | "purple";

export type BadgeSize = "sm" | "md";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  children: ReactNode;
  variant?: BadgeVariant;
  size?: BadgeSize;
  dot?: boolean;
  className?: string;
}

const variantStyles: Record<BadgeVariant, { badge: string; dot: string }> = {
  default: {
    badge: "bg-slate-800 text-slate-300 border-slate-700/60",
    dot: "bg-slate-400",
  },
  primary: {
    badge: "bg-blue-500/10 text-blue-400 border-blue-500/25",
    dot: "bg-blue-400",
  },
  success: {
    badge: "bg-emerald-500/10 text-emerald-400 border-emerald-500/25",
    dot: "bg-emerald-400",
  },
  warning: {
    badge: "bg-amber-500/10 text-amber-400 border-amber-500/25",
    dot: "bg-amber-400",
  },
  danger: {
    badge: "bg-red-500/10 text-red-400 border-red-500/25",
    dot: "bg-red-400",
  },
  info: {
    badge: "bg-cyan-500/10 text-cyan-400 border-cyan-500/25",
    dot: "bg-cyan-400",
  },
  purple: {
    badge: "bg-purple-500/10 text-purple-400 border-purple-500/25",
    dot: "bg-purple-400",
  },
};

const sizeStyles: Record<BadgeSize, string> = {
  sm: "px-2 py-0.5 text-[11px] font-medium rounded-md gap-1.5",
  md: "px-2.5 py-1 text-xs font-medium rounded-lg gap-2",
};

export default function Badge({
  children,
  variant = "default",
  size = "md",
  dot = false,
  className = "",
  ...props
}: BadgeProps) {
  const config = variantStyles[variant];

  return (
    <span
      {...props}
      className={`
        inline-flex items-center border tracking-wide select-none
        ${config.badge}
        ${sizeStyles[size]}
        ${className}
      `}
    >
      {dot && (
        <span
          className={`h-1.5 w-1.5 rounded-full shrink-0 ${config.dot}`}
          aria-hidden="true"
        />
      )}
      <span>{children}</span>
    </span>
  );
}
