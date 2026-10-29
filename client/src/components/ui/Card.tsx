import type { ReactNode } from "react";

interface CardProps {
  children: ReactNode;
}

export default function Card({ children }: CardProps) {
  return (
    <div className="rounded-2xl bg-slate-800 p-8 shadow-2xl">
      {children}
    </div>
  );
}