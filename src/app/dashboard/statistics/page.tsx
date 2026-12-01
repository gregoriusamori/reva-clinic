"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarCheck, CheckCircle2, ClipboardList, Ticket } from "lucide-react";
import { BarsChart, DonutChart, TrendChart } from "@/components/charts";
import { RoleGuard } from "@/components/session-provider";
import { PageHeader, StatCard } from "@/components/shared";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { BOOKING_STATUS, QUEUE_STATUS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { formatDate, todayISO, unwrap } from "@/lib/utils";
import type { BookingStatus, PoliStat, QueueStatus, VisitStat } from "@/types";

export default function StatisticsPage() {
  return (
    <RoleGuard roles={["admin", "receptionist"]}>
      <StatisticsContent />
    </RoleGuard>
  );
}

function StatisticsContent() {
  const supabase = createClient();
  const [from, setFrom] = useState(todayISO(-29));
  const [to, setTo] = useState(todayISO());

  const { data: visitStats = [] } = useQuery({
    queryKey: ["stats", "visits", from, to],
    queryFn: async () => unwrap<VisitStat[]>(await supabase.rpc("get_visit_stats", { p_from: from, p_to: to })),
  });

  const { data: poliStats = [] } = useQuery({
    queryKey: ["stats", "polis", from, to],
    queryFn: async () => unwrap<PoliStat[]>(await supabase.rpc("get_poli_stats", { p_from: from, p_to: to })),
  });

  const { data: queueStatuses = [] } = useQuery({
    queryKey: ["stats", "queues", from, to],
    queryFn: async () => {
      const rows = unwrap<{ status: QueueStatus }[]>(
        await supabase.from("queues").select("status").gte("queue_date", from).lte("queue_date", to),
      );
      const map = new Map<QueueStatus, number>();
      for (const r of rows) map.set(r.status, (map.get(r.status) ?? 0) + 1);
      return Array.from(map.entries()).map(([status, value]) => ({ name: QUEUE_STATUS[status].label, value }));
    },
  });

  const { data: bookingStatuses = [] } = useQuery({
    queryKey: ["stats", "bookings", from, to],
    queryFn: async () => {
      const rows = unwrap<{ status: BookingStatus }[]>(
        await supabase.from("bookings").select("status").gte("visit_date", from).lte("visit_date", to),
      );
      const map = new Map<BookingStatus, number>();
      for (const r of rows) map.set(r.status, (map.get(r.status) ?? 0) + 1);
      return Array.from(map.entries()).map(([status, value]) => ({ name: BOOKING_STATUS[status].label, value }));
    },
  });

  const totalVisits = visitStats.reduce((sum, d) => sum + Number(d.total), 0);
  const completedVisits = visitStats.reduce((sum, d) => sum + Number(d.completed), 0);
  const totalQueues = poliStats.reduce((sum, d) => sum + Number(d.total_queues), 0);
  const totalBookings = poliStats.reduce((sum, d) => sum + Number(d.total_bookings), 0);

  return (
    <div>
      <PageHeader title="Statistik Klinik" description="Analisis kunjungan, antrean, booking, dan performa poli.">
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-40" />
        <span className="text-sm text-muted-foreground">s/d</span>
        <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-40" />
      </PageHeader>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard title="Total Kunjungan" value={totalVisits} icon={ClipboardList} />
        <StatCard title="Pemeriksaan Selesai" value={completedVisits} icon={CheckCircle2} tone="emerald" />
        <StatCard title="Total Antrean" value={totalQueues} icon={Ticket} tone="blue" />
        <StatCard title="Booking Aktif" value={totalBookings} icon={CalendarCheck} tone="amber" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Tren Kunjungan Harian</CardTitle>
            <CardDescription>
              Periode {formatDate(from)} – {formatDate(to)}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <TrendChart
              data={visitStats.map((d) => ({ ...d, label: formatDate(d.day, { day: "2-digit", month: "short" }) }))}
              xKey="label"
              series={[
                { key: "total", label: "Kunjungan" },
                { key: "completed", label: "Selesai" },
              ]}
              height={320}
            />
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Perbandingan per Poli</CardTitle>
            <CardDescription>Kunjungan, antrean, dan booking</CardDescription>
          </CardHeader>
          <CardContent>
            <BarsChart
              data={poliStats as unknown as Record<string, unknown>[]}
              xKey="poli_name"
              series={[
                { key: "total_visits", label: "Kunjungan" },
                { key: "total_queues", label: "Antrean" },
                { key: "total_bookings", label: "Booking" },
              ]}
              height={300}
            />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Distribusi Status Antrean</CardTitle>
          </CardHeader>
          <CardContent>
            <DonutChart data={queueStatuses} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Distribusi Status Booking</CardTitle>
          </CardHeader>
          <CardContent>
            <DonutChart data={bookingStatuses} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
