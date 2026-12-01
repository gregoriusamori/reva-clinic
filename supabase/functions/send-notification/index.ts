// Edge Function: send-notification
// Broadcast notifikasi ke role tertentu / semua user / user spesifik.
// POST { title, message, target: "all" | "admin" | "receptionist" | "doctor" | "patient", user_id? }
import { adminClient, corsHeaders, handleError, HttpError, json, requireRole } from "../_shared/utils.ts";

const TARGETS = ["all", "admin", "receptionist", "doctor", "patient"];

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { user } = await requireRole(req, ["admin", "receptionist"]);
    const body = await req.json();
    const title = String(body.title ?? "").trim();
    const message = String(body.message ?? "").trim();
    const target = String(body.target ?? "all");
    const userId = body.user_id ? String(body.user_id) : null;

    if (title.length < 3) throw new HttpError(422, "Judul minimal 3 karakter");
    if (message.length < 3) throw new HttpError(422, "Pesan minimal 3 karakter");
    if (!userId && !TARGETS.includes(target)) throw new HttpError(422, "Target tidak valid");

    const admin = adminClient();
    let recipients: string[] = [];
    if (userId) {
      recipients = [userId];
    } else {
      let q = admin.from("profiles").select("id").eq("is_active", true);
      if (target !== "all") q = q.eq("role", target);
      const { data, error } = await q;
      if (error) throw error;
      recipients = (data ?? []).map((p: { id: string }) => p.id);
    }

    if (recipients.length === 0) return json({ data: { sent: 0 } });

    const rows = recipients.map((id) => ({ user_id: id, title, message, type: "info", link: "/dashboard/notifications" }));
    const { error } = await admin.from("notifications").insert(rows);
    if (error) throw error;

    await admin.from("activity_logs").insert({
      user_id: user.id,
      action: "broadcast_notification",
      table_name: "notifications",
      description: `Mengirim notifikasi "${title}" ke ${userId ? "1 user" : target} (${recipients.length} penerima)`,
    });

    return json({ data: { sent: recipients.length } });
  } catch (e) {
    return handleError(e);
  }
});
