import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface RevenueDataPoint {
  month: string;
  revenue: number;
}

function formatCurrency(value: number) {
  if (value >= 10000000) {
    return `₹${(value / 10000000).toFixed(2)}Cr`;
  }
  if (value >= 100000) {
    return `₹${(value / 100000).toFixed(1)}L`;
  }
  if (value >= 1000) {
    return `₹${(value / 1000).toFixed(1)}k`;
  }
  return `₹${value}`;
}

function formatTooltip(value: number) {
  return `₹${Number(value).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function RevenueChart({
  data,
  valueLabel = "Revenue",
}: {
  data: RevenueDataPoint[];
  valueLabel?: string;
}) {
  return (
    <div className="h-80 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart
          data={data}
          margin={{
            top: 15,
            right: 15,
            left: 5,
            bottom: 5,
          }}
        >
          <defs>
            <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.4} />
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
            </linearGradient>
            <linearGradient id="strokeGradient" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#3b82f6" />
              <stop offset="50%" stopColor="#6366f1" />
              <stop offset="100%" stopColor="#06b6d4" />
            </linearGradient>
          </defs>

          <CartesianGrid
            stroke="rgba(255, 255, 255, 0.05)"
            strokeDasharray="4 4"
            vertical={false}
          />

          <XAxis
            dataKey="month"
            axisLine={false}
            tickLine={false}
            dy={8}
            tick={{
              fill: "#94a3b8",
              fontSize: 11,
              fontWeight: 500,
            }}
          />

          <YAxis
            axisLine={false}
            tickLine={false}
            dx={-4}
            tick={{
              fill: "#94a3b8",
              fontSize: 11,
              fontWeight: 500,
            }}
            tickFormatter={formatCurrency}
          />

          <Tooltip
            cursor={{ stroke: "rgba(59, 130, 246, 0.3)", strokeWidth: 1.5, strokeDasharray: "4 4" }}
            content={({ active, payload, label }) => {
              if (active && payload && payload.length) {
                return (
                  <div className="rounded-xl border border-slate-700/80 bg-slate-900/95 p-3 shadow-xl backdrop-blur-md">
                    <p className="text-xs font-medium text-slate-400 mb-1">{label}</p>
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-blue-500 shadow-xs" />
                      <span className="text-xs text-slate-300 font-medium">{valueLabel}:</span>
                      <span className="text-sm font-bold text-white">
                        {formatTooltip(Number(payload[0].value))}
                      </span>
                    </div>
                  </div>
                );
              }
              return null;
            }}
          />

          <Area
            type="monotone"
            dataKey="revenue"
            stroke="url(#strokeGradient)"
            strokeWidth={3}
            fill="url(#revenueGradient)"
            isAnimationActive={true}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
