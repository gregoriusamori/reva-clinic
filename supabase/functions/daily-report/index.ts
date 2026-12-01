// Edge Function: daily-report
// Membuat ringkasan operasional harian & mengirimkannya ke semua admin.
// Dipanggil oleh Supabase Cron (pg_cron + pg_net) dengan header `x-cron-secret`.
// Set secret: supabase secrets set CRON_SECRET=xxxxx
import { adminClient, corsHeaders, handleError, HttpError, json } from "../_shared/utils.ts";

function jakartaDate(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(d);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const secret = Deno.env.get("CRON_SECRET");
    if (!secret || req.headers.get("x-cron-secret") !== secret) throw new HttpError(401, "Unauthorized");

    const body = await req.json().catch(() => ({}));
    const date: string = body.date ?? jakartaDate(-1);
    const admin = adminClient();

    const count = async (table: string, build: (q: any) => any) => {
      const { count, error } = await build(admin.from(table).select("id", { count: "exact", head: true }));
      if (error) throw error;
      return count ?? 0;
    };

    const [visits, completed, queues, skipped, bookings, cancelled, newPatients] = await Promise.all([
      count("visits", (q) => q.eq("visit_date", date)),
      count("visits", (q) => q.eq("visit_date", date).eq("status", "completed")),
      count("queues", (q) => q.eq("queue_date", date)),
      count("queues", (q) => q.eq("queue_date", date).eq("status", "skipped")),
      count("bookings", (q) => q.eq("visit_date", date)),
      count("bookings", (q) => q.eq("visit_date", date).eq("status", "cancelled")),
      count("patients", (q) => q.gte("created_at", `${date}T00:00:00+07:00`).lt("created_at", `${date}T23:59:59.999+07:00`)),
    ]);

    const summary = { date, visits, completed, queues, skipped, bookings, cancelled, newPatients };
    const message =
      `Kunjungan: ${visits} (selesai ${completed}) | Antrean: ${queues} (dilewati ${skipped}) | ` +
      `Booking: ${bookings} (batal ${cancelled}) | Pasien baru: ${newPatients}`;

    const { data: admins } = await admin.from("profiles").select("id").eq("role", "admin").eq("is_active", true);
    if (admins?.length) {
      await admin.from("notifications").insert(
        admins.map((a: { id: string }) => ({
          user_id: a.id,
          title: `Laporan Harian ${date}`,
          message,
          type: "system",
          link: "/dashboard/reports",
        })),
      );
    }

    await admin.from("activity_logs").insert({ action: "daily_report", description: message, new_data: summary });
    return json({ data: summary });
  } catch (e) {
    return handleError(e);
  }
});
