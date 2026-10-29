import type { InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

export default function Input({
  label,
  className = "",
  ...props
}: InputProps) {
  return (
    <div className="space-y-2">
      <label className="block text-sm text-slate-300">
        {label}
      </label>

      <input
        {...props}
        className={`
          w-full
          rounded-xl
          border
          border-slate-600
          bg-slate-700
          px-4
          py-3
          text-white
          outline-none
          transition
          focus:border-blue-500
          ${className}
        `}
      />
    </div>
  );
}