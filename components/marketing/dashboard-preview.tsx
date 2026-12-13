"use client";

import { useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { cn } from "@/lib/utils";

/** Interactive preview of the fleet dashboard. All numbers are fictional sample data. */
const SERIES = {
  "6m": [
    { m: "Jul", v: 8420 }, { m: "Aug", v: 11250 }, { m: "Sep", v: 9310 }, { m: "Oct", v: 12880 }, { m: "Nov", v: 10140 }, { m: "Dec", v: 7960 },
  ],
  "12m": [
    { m: "Jan", v: 9120 }, { m: "Feb", v: 7840 }, { m: "Mar", v: 10460 }, { m: "Apr", v: 8990 }, { m: "May", v: 12310 }, { m: "Jun", v: 9870 },
    { m: "Jul", v: 8420 }, { m: "Aug", v: 11250 }, { m: "Sep", v: 9310 }, { m: "Oct", v: 12880 }, { m: "Nov", v: 10140 }, { m: "Dec", v: 7960 },
  ],
};

const TABS = ["Overview", "Repairs", "Maintenance"] as const;

const REPAIRS = [
  { unit: "TRK-118", issue: "Air dryer leak", status: "Awaiting approval", tone: "warn" },
  { unit: "TRK-204", issue: "Brake chamber replacement", status: "In progress", tone: "info" },
  { unit: "TRK-077", issue: "Check engine light", status: "Reported", tone: "muted" },
  { unit: "TRL-311", issue: "Marker lamp out", status: "Completed", tone: "ok" },
];
const MAINT = [
  { unit: "TRK-152", task: "Oil change", due: "Overdue by 640 mi", tone: "bad" },
  { unit: "TRK-090", task: "Annual DOT inspection", due: "Due in 9 days", tone: "warn" },
  { unit: "TRK-204", task: "Tire rotation", due: "Due in 2,100 mi", tone: "muted" },
];
const TONE: Record<string, string> = {
  ok: "bg-success/15 text-success",
  info: "bg-primary/15 text-primary",
  warn: "bg-warning/20 text-[oklch(0.45_0.12_70)] dark:text-warning",
  bad: "bg-destructive/12 text-destructive",
  muted: "bg-muted text-muted-foreground",
};

const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export function DashboardPreview() {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Overview");
  const [range, setRange] = useState<"6m" | "12m">("6m");
  const data = SERIES[range];
  const total = data.reduce((s, d) => s + d.v, 0);

  return (
    <div className="overflow-hidden rounded-2xl border border-white/10 bg-card text-card-foreground shadow-2xl shadow-black/40">
      <div className="flex items-center gap-1 border-b px-3 pt-3" role="tablist" aria-label="Dashboard preview">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={cn(
              "-mb-px min-h-11 border-b-2 px-3 text-sm font-semibold transition-colors",
              tab === t ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
            )}
          >
            {t}
          </button>
        ))}
        <span className="ml-auto pb-2 text-xs text-muted-foreground">Sample data</span>
      </div>

      {tab === "Overview" && (
        <div className="p-4 sm:p-5" role="tabpanel">
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ["Vehicles", "24"],
              ["Available", "21"],
              ["In repair", "2"],
              ["Unpaid invoices", "$6,480"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-muted px-3 py-2.5">
                <dt className="text-xs text-muted-foreground">{k}</dt>
                <dd className="font-heading text-xl font-extrabold [font-stretch:112%]">{v}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">
              Repair &amp; maintenance spend · <span className="text-primary">{usd(total)}</span>
            </p>
            <div className="flex rounded-lg border p-0.5" role="group" aria-label="Date range">
              {(["6m", "12m"] as const).map((r) => (
                <button
                  key={r}
                  aria-pressed={range === r}
                  onClick={() => setRange(r)}
                  className={cn("min-h-9 rounded-md px-3 text-xs font-semibold", range === r ? "bg-primary text-primary-foreground" : "text-muted-foreground")}
                >
                  {r === "6m" ? "6 months" : "12 months"}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-2 h-44">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={data} margin={{ top: 8, right: 4, left: -8, bottom: 0 }}>
                <defs>
                  <linearGradient id="spend" x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0%" stopColor="var(--chart-1)" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="var(--chart-1)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="var(--border)" />
                <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} />
                <YAxis tickLine={false} axisLine={false} width={44} tick={{ fill: "var(--muted-foreground)", fontSize: 12 }} tickFormatter={(v) => `$${v / 1000}k`} />
                <Tooltip
                  formatter={(v) => [usd(Number(v)), "Spend"]}
                  contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8, color: "var(--popover-foreground)" }}
                />
                <Area type="monotone" dataKey="v" stroke="var(--chart-1)" strokeWidth={2.5} fill="url(#spend)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}

      {tab === "Repairs" && (
        <ul className="divide-y" role="tabpanel">
          {REPAIRS.map((r) => (
            <li key={r.unit} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
              <span className="w-20 shrink-0 font-semibold">{r.unit}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{r.issue}</span>
              <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold", TONE[r.tone])}>{r.status}</span>
            </li>
          ))}
        </ul>
      )}

      {tab === "Maintenance" && (
        <ul className="divide-y" role="tabpanel">
          {MAINT.map((r) => (
            <li key={r.unit + r.task} className="flex items-center gap-3 px-4 py-3.5 sm:px-5">
              <span className="w-20 shrink-0 font-semibold">{r.unit}</span>
              <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">{r.task}</span>
              <span className={cn("shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold", TONE[r.tone])}>{r.due}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
