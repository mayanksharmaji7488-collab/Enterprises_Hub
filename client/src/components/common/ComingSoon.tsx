import { Construction } from "lucide-react";

interface ComingSoonProps {
  title: string;
  description: string;
}

export default function ComingSoon({
  title,
  description,
}: ComingSoonProps) {
  return (
    <div className="flex min-h-[calc(100vh-8rem)] items-center justify-center">
      <div className="max-w-md text-center">

        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-400">
          <Construction size={30} />
        </div>

        <h1 className="mt-6 text-3xl font-bold text-white">
          {title}
        </h1>

        <p className="mt-3 text-slate-400">
          {description}
        </p>

        <div className="mt-6 inline-flex rounded-full border border-slate-800 bg-slate-950 px-4 py-2 text-sm text-slate-500">
          Module under development
        </div>

      </div>
    </div>
  );
}