import { Badge } from "@/components/ui/badge";
import { BOOKING_STATUS, QUEUE_STATUS, VISIT_STATUS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import type { BookingStatus, QueueStatus, VisitStatus } from "@/types";

type Props =
  | { kind: "queue"; status: QueueStatus }
  | { kind: "booking"; status: BookingStatus }
  | { kind: "visit"; status: VisitStatus };

export function StatusBadge(props: Props) {
  const meta =
    props.kind === "queue"
      ? QUEUE_STATUS[props.status]
      : props.kind === "booking"
        ? BOOKING_STATUS[props.status]
        : VISIT_STATUS[props.status];
  return (
    <Badge variant="outline" className={cn(meta.className)}>
      {meta.label}
    </Badge>
  );
}

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{title}</h1>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      {children && <div className="no-print flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function StatCard({
  title,
  value,
  hint,
  icon: Icon,
  tone = "teal",
}: {
  title: string;
  value: React.ReactNode;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  tone?: "teal" | "blue" | "amber" | "violet" | "rose" | "emerald";
}) {
  const tones = {
    teal: "bg-teal-50 text-teal-700",
    blue: "bg-blue-50 text-blue-700",
    amber: "bg-amber-50 text-amber-700",
    violet: "bg-violet-50 text-violet-700",
    rose: "bg-rose-50 text-rose-700",
    emerald: "bg-emerald-50 text-emerald-700",
  };
  return (
    <div className="flex items-center gap-4 rounded-xl border bg-card p-5 shadow-sm">
      <div className={cn("flex size-12 shrink-0 items-center justify-center rounded-lg", tones[tone])}>
        <Icon className="size-6" />
      </div>
      <div className="min-w-0">
        <p className="truncate text-sm text-muted-foreground">{title}</p>
        <p className="text-2xl font-bold">{value}</p>
        {hint && <p className="truncate text-xs text-muted-foreground">{hint}</p>}
      </div>
    </div>
  );
}
