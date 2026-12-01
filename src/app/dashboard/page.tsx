"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  CalendarCheck,
  ClipboardList,
  Clock,
  Hourglass,
  Stethoscope,
  Ticket,
  UserPlus,
  Users,
} from "lucide-react";
import { BarsChart, TrendChart } from "@/components/charts";
import { useSession } from "@/components/session-provider";
import { PageHeader, StatCard, StatusBadge } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useRealtime } from "@/hooks/use-clinic";
import { createClient } from "@/lib/supabase/client";
import { formatClock, formatDate, formatTime, todayISO, unwrap } from "@/lib/utils";
import type { BookingRow, DashboardSummary, PoliStat, QueueBoardItem, QueueRow, VisitStat } from "@/types";

export default function DashboardPage() {
  const { profile } = useSession();
  return profile.role === "patient" ? <PatientDashboard /> : <StaffDashboard />;
}

function StaffDashboard() {
  const { profile } = useSession();
  const supabase = createClient();
  const today = todayISO();
  const from = todayISO(-13);

  const { data: s } = useQuery({
    queryKey: ["dashboard", "summary"],
    queryFn: async () => unwrap<DashboardSummary>(await supabase.from("v_dashboard_summary").select("*").single()),
  });
  const { data: daily = [] } = useQuery({
    queryKey: ["dashboard", "daily", from, today],
    queryFn: async () => unwrap<VisitStat[]>(await supabase.rpc("get_visit_stats", { p_from: from, p_to: today })),
  });
  const { data: poli = [] } = useQuery({
    queryKey: ["dashboard", "poli", today],
    queryFn: async () => unwrap<PoliStat[]>(await supabase.rpc("get_poli_stats", { p_from: today, p_to: today })),
  });
  const { data: activeQueues = [], isLoading } = useQuery({
    queryKey: ["queues", "dashboard", today],
    queryFn: async () =>
      unwrap<QueueRow[]>(
        await supabase
          .from("v_queue_board")
          .select("*")
          .eq("queue_date", today)
          .in("status", ["waiting", "called", "in_progress"])
          .order("created_at")
          .limit(10),
      ),
  });
  useRealtime("queues", ["queues"]);
  useRealtime("queues", ["dashboard"]);

  return (
    <div>
      <PageHeader title={`Selamat datang, ${profile.full_name}`} description="Ringkasan operasional klinik hari ini.">
        <Button asChild>
          <Link href="/dashboard/queues">Kelola Antrean</Link>
        </Button>
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Antrean hari ini" value={s?.queues_today ?? "-"} hint={`${s?.queues_waiting ?? 0} menunggu · ${s?.queues_serving ?? 0} dilayani`} icon={Ticket} />
        <StatCard title="Kunjungan hari ini" value={s?.visits_today ?? "-"} hint={`${s?.queues_done ?? 0} antrean selesai`} icon={ClipboardList} tone="blue" />
        <StatCard title="Booking hari ini" value={s?.bookings_today ?? "-"} hint={`${s?.bookings_pending ?? 0} menunggu konfirmasi`} icon={CalendarCheck} tone="amber" />
        <StatCard title="Rata-rata tunggu" value={s?.avg_wait_minutes != null ? `${s.avg_wait_minutes} mnt` : "-"} hint="Dari ambil antrean s/d dilayani" icon={Hourglass} tone="violet" />
        <StatCard title="Total pasien" value={s?.total_patients ?? "-"} hint={`${s?.new_patients_today ?? 0} pasien baru hari ini`} icon={Users} tone="emerald" />
        <StatCard title="Dokter aktif" value={s?.active_doctors ?? "-"} icon={Stethoscope} tone="rose" />
        <StatCard title="Poli aktif" value={s?.active_polis ?? "-"} icon={UserPlus} tone="teal" />
        <StatCard title="Jam" value={new Intl.DateTimeFormat("id-ID", { timeStyle: "short", timeZone: "Asia/Jakarta" }).format(new Date())} hint={formatDate(today)} icon={Clock} tone="blue" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader>
            <CardTitle>Kunjungan 14 hari terakhir</CardTitle>
            <CardDescription>Total kunjungan & yang telah selesai diperiksa</CardDescription>
          </CardHeader>
          <CardContent>
            <TrendChart
              data={daily.map((d) => ({ ...d, label: formatDate(d.day, { day: "2-digit", month: "short" }) }))}
              xKey="label"
              series={[
                { key: "total", label: "Kunjungan" },
                { key: "completed", label: "Selesai" },
              ]}
            />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Antrean per poli</CardTitle>
            <CardDescription>Hari ini</CardDescription>
          </CardHeader>
          <CardContent>
            <BarsChart data={poli as unknown as Record<string, unknown>[]} xKey="poli_name" series={[{ key: "total_queues", label: "Antrean" }]} horizontal />
          </CardContent>
        </Card>
      </div>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Antrean aktif</CardTitle>
          <CardDescription>Update otomatis secara real-time</CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>No.</TableHead>
                <TableHead>Pasien</TableHead>
                <TableHead>Poli</TableHead>
                <TableHead>Dokter</TableHead>
                <TableHead>Jam ambil</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {activeQueues.length === 0 && <TableEmpty colSpan={6} loading={isLoading} text="Tidak ada antrean aktif" />}
              {activeQueues.map((q) => (
                <TableRow key={q.id}>
                  <TableCell className="font-mono font-bold">{q.queue_code}</TableCell>
                  <TableCell>{q.patient_name}</TableCell>
                  <TableCell>{q.poli_name}</TableCell>
                  <TableCell>{q.doctor_name ?? "-"}</TableCell>
                  <TableCell>{formatClock(q.created_at)}</TableCell>
                  <TableCell>
                    <StatusBadge kind="queue" status={q.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}

function PatientDashboard() {
  const { profile, patientId } = useSession();
  const supabase = createClient();
  const today = todayISO();

  const { data: myQueues = [] } = useQuery({
    queryKey: ["queues", "mine", today],
    enabled: !!patientId,
    queryFn: async () =>
      unwrap<QueueRow[]>(
        await supabase.from("v_queue_board").select("*").eq("queue_date", today).eq("patient_id", patientId!).order("created_at"),
      ),
  });
  const { data: board = [] } = useQuery({
    queryKey: ["queues", "board"],
    queryFn: async () => unwrap<QueueBoardItem[]>(await supabase.rpc("get_queue_board")),
  });
  const { data: bookings = [] } = useQuery({
    queryKey: ["bookings", "upcoming"],
    enabled: !!patientId,
    queryFn: async () =>
      unwrap<BookingRow[]>(
        await supabase
          .from("v_booking_list")
          .select("*")
          .eq("patient_id", patientId!)
          .gte("visit_date", today)
          .in("status", ["pending", "confirmed", "checked_in"])
          .order("visit_date")
          .limit(5),
      ),
  });
  useRealtime("queues", ["queues"]);
  useRealtime("bookings", ["bookings"]);

  return (
    <div>
      <PageHeader title={`Halo, ${profile.full_name}`} description="Pantau antrean dan jadwal kunjungan Anda.">
        <Button variant="outline" asChild>
          <Link href="/dashboard/queues">Ambil Antrean</Link>
        </Button>
        <Button asChild>
          <Link href="/dashboard/bookings">Booking Kunjungan</Link>
        </Button>
      </PageHeader>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Antrean saya hari ini</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {myQueues.length === 0 && <p className="text-sm text-muted-foreground">Anda belum memiliki antrean hari ini.</p>}
            {myQueues.map((q) => {
              const b = board.find((x) => x.poli_id === q.poli_id);
              return (
                <div key={q.id} className="flex items-center justify-between rounded-lg border p-4">
                  <div>
                    <p className="text-sm text-muted-foreground">{q.poli_name}</p>
                    <p className="font-mono text-4xl font-black text-primary">{q.queue_code}</p>
                    <p className="text-xs text-muted-foreground">Sedang dipanggil: {b?.current_code ?? "-"}</p>
                  </div>
                  <StatusBadge kind="queue" status={q.status} />
                </div>
              );
            })}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>Booking mendatang</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {bookings.length === 0 && <p className="text-sm text-muted-foreground">Tidak ada booking mendatang.</p>}
            {bookings.map((b) => (
              <div key={b.id} className="flex items-center justify-between rounded-lg border p-4">
                <div>
                  <p className="font-medium">{b.poli_name}</p>
                  <p className="text-sm text-muted-foreground">
                    {formatDate(b.visit_date, { weekday: "long", day: "2-digit", month: "long", year: "numeric" })}
                    {b.start_time && ` · ${formatTime(b.start_time)}-${formatTime(b.end_time)}`}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {b.booking_code} · {b.doctor_name ?? "Dokter bertugas"}
                  </p>
                </div>
                <StatusBadge kind="booking" status={b.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
