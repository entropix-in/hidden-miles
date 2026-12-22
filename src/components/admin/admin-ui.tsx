import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Plus,
  Settings2,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const statTones = {
  blue: "bg-(--studio-pine-wash) text-(--studio-pine)",
  gold: "bg-gold-100 text-gold-700",
  navy: "bg-(--studio-pine-wash) text-(--studio-secondary)",
  emerald: "bg-emerald-50 text-emerald-700",
} as const;

const trendTones = {
  blue: "text-(--studio-pine)",
  gold: "text-gold-600",
  navy: "text-(--studio-secondary)",
  emerald: "text-emerald-600",
} as const;

export function AdminSparkline({
  id,
  values,
  labels,
  tone,
}: {
  id: string;
  values: number[];
  labels?: string[];
  tone: keyof typeof trendTones;
}) {
  const width = 240;
  const height = 56;
  const pad = 4;
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min || 1;
  const points = values.map((value, index) => [
    pad + (index / Math.max(1, values.length - 1)) * (width - pad * 2),
    max === min ? height / 2 : pad + (1 - (value - min) / span) * (height - pad * 2),
  ]);
  // Smooth the line with a monotone-ish cubic through the midpoints.
  const line = points.reduce((path, [x, y], index) => {
    if (index === 0) return `M${x},${y}`;
    const [px, py] = points[index - 1];
    const cx = (px + x) / 2;
    return `${path} C${cx},${py} ${cx},${y} ${x},${y}`;
  }, "");
  const [lastX, lastY] = points[points.length - 1];
  const area = `${line} L${lastX},${height} L${points[0][0]},${height} Z`;
  const gradientId = `spark-${id}`;

  return (
    <div className={cn("mt-4", trendTones[tone])}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        preserveAspectRatio="none"
        className="h-14 w-full overflow-visible"
        role="img"
        aria-label="Trend across the selected period"
      >
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>
        <line x1={pad} x2={width - pad} y1={height - 0.5} y2={height - 0.5} stroke="currentColor" strokeOpacity="0.12" strokeDasharray="2 4" />
        <path d={area} fill={`url(#${gradientId})`} />
        <path d={line} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="relative -mt-14 h-14 pointer-events-none" aria-hidden>
        <span
          className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-current shadow-sm"
          style={{ left: `${(lastX / width) * 100}%`, top: `${(lastY / height) * 100}%` }}
        />
      </div>
      {labels?.length ? (
        <div className="mt-1.5 flex justify-between text-[11px] font-medium text-stone-400">
          <span>{labels[0]}</span>
          <span>{labels[labels.length - 1]}</span>
        </div>
      ) : null}
    </div>
  );
}

export function AdminStatCard({
  label,
  value,
  detail,
  icon: Icon,
  tone,
  trend,
  trendLabels,
}: {
  label: string;
  value: React.ReactNode;
  detail: React.ReactNode;
  icon: LucideIcon;
  tone: keyof typeof statTones;
  trend?: number[];
  trendLabels?: string[];
}) {
  return (
    <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-sm shadow-navy-950/[0.03]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-stone-500">
          {label}
        </p>
        <span
          className={cn(
            "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
            statTones[tone],
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <p className="mt-3 text-2xl font-semibold leading-none tracking-tight text-(--studio-text)">
        {value}
      </p>
      <p className="mt-2 text-sm font-medium leading-4 text-stone-500">
        {detail}
      </p>
      {trend && trend.length > 1 ? (
        <AdminSparkline
          id={label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}
          values={trend}
          labels={trendLabels}
          tone={tone}
        />
      ) : null}
    </div>
  );
}


export function AdminNotice({
  notice,
  error,
}: {
  notice?: string;
  error?: string;
}) {
  if (!notice && !error) return null;

  return (
    <div
      className={
        error
          ? "mb-4 flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700"
          : "mb-4 flex items-start gap-3 rounded-2xl border border-navy-200 bg-(--studio-pine-wash) px-4 py-3 text-sm font-medium text-(--studio-secondary)"
      }
    >
      {error ? (
        <AlertTriangle className="mt-1 h-4 w-4 shrink-0" />
      ) : (
        <CheckCircle2 className="mt-1 h-4 w-4 shrink-0" />
      )}
      <span>{error || notice}</span>
    </div>
  );
}

export function AdminPageHeader({
  title,
  description,
  actionHref,
  actionLabel,
  actions,
}: {
  title: string;
  description?: string;
  actionHref?: string;
  actionLabel?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="admin-page-title">
          {title}
        </h1>
        {description ? <p className="admin-editor-help mt-1">{description}</p> : null}
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        {actions}
        {actionHref && actionLabel ? (
          <Link href={actionHref} className="btn-primary shrink-0">
            <Plus className="h-4 w-4" />
            {actionLabel}
          </Link>
        ) : null}
      </div>
    </div>
  );
}

export function DatabaseSetupNotice({
  configured,
  error,
}: {
  configured: boolean;
  error?: string;
}) {
  if (configured && !error) return null;

  return (
    <div className="rounded-3xl border border-(--studio-rule) bg-(--studio-pine-wash) p-5 sm:p-6">
      <span className="grid h-12 w-12 place-items-center rounded-full bg-(--studio-pine-wash) text-(--studio-pine)">
        <Database className="h-6 w-6" />
      </span>
      <h2 className="mt-4 text-base font-semibold text-(--studio-text)">
        Connect your MySQL database
      </h2>
      <p className="mt-1 max-w-2xl text-sm leading-5 text-stone-600">
        The admin panel is ready, but it needs MySQL before content can be
        saved. Start MySQL with Docker Compose, then run the migrations.
      </p>
      <pre className="mt-4 overflow-x-auto rounded-2xl bg-(--studio-text) p-4 text-sm leading-6 text-sand-100">
{`docker compose up -d
pnpm db:migrate

# then open
http://localhost:3000/admin`}
      </pre>
      <p className="mt-4 text-sm leading-5 text-stone-500">
        <Settings2 className="mr-1 inline h-3.5 w-3.5" />
        Running without Docker? Set <code className="font-medium">DB_HOST</code>,{" "}
        <code className="font-medium">DB_NAME</code>,{" "}
        <code className="font-medium">DB_USER</code> and{" "}
        <code className="font-medium">DB_PASSWORD</code> in your environment.
      </p>
      {error ? (
        <p className="mt-4 rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function AdminEmptyState({
  title,
  description,
  actionHref,
  actionLabel,
}: {
  title: string;
  description: string;
  actionHref?: string;
  actionLabel?: string;
}) {
  return (
    <div className="rounded-3xl border border-dashed border-stone-300 bg-white px-5 py-14 text-center">
      <span className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-sand-200 text-(--studio-pine)">
        <Plus className="h-5 w-5" />
      </span>
      <h2 className="mt-4 text-base font-semibold text-(--studio-text)">
        {title}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-stone-500">
        {description}
      </p>
      {actionHref && actionLabel ? (
        <Link href={actionHref} className="btn-primary mt-6">
          <Plus className="h-4 w-4" />
          {actionLabel}
        </Link>
      ) : null}
    </div>
  );
}
