// Edge Function: admin-create-user
// Membuat akun staf (admin / resepsionis / dokter) - hanya bisa dipanggil admin.
// POST { email, password, full_name, role, phone?, doctor_id? }
import { adminClient, corsHeaders, handleError, HttpError, json, requireRole } from "../_shared/utils.ts";

const STAFF_ROLES = ["admin", "receptionist", "doctor"] as const;

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  try {
    const { user } = await requireRole(req, ["admin"]);
    const body = await req.json();

    const email = String(body.email ?? "").trim().toLowerCase();
    const password = String(body.password ?? "");
    const fullName = String(body.full_name ?? "").trim();
    const role = String(body.role ?? "");
    const phone = body.phone ? String(body.phone) : null;
    const doctorId = body.doctor_id ? String(body.doctor_id) : null;

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(422, "Email tidak valid");
    if (password.length < 8) throw new HttpError(422, "Password minimal 8 karakter");
    if (fullName.length < 3) throw new HttpError(422, "Nama minimal 3 karakter");
    if (!STAFF_ROLES.includes(role as (typeof STAFF_ROLES)[number])) throw new HttpError(422, "Role tidak valid");

    const admin = adminClient();
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { full_name: fullName, phone },
      app_metadata: { role },
    });
    if (error) throw new HttpError(400, error.message);

    const newId = data.user.id;
    // Pastikan role benar & hapus data pasien otomatis (akun staf bukan pasien)
    await admin.from("profiles").update({ role, full_name: fullName, phone }).eq("id", newId);
    await admin.from("patients").delete().eq("profile_id", newId);

    if (role === "doctor" && doctorId) {
      await admin.from("doctors").update({ profile_id: newId }).eq("id", doctorId);
    }

    await admin.from("activity_logs").insert({
      user_id: user.id,
      action: "create_user",
      table_name: "profiles",
      record_id: newId,
      description: `Membuat akun ${role}: ${email}`,
    });

    return json({ data: { id: newId, email, role, full_name: fullName } }, 201);
  } catch (e) {
    return handleError(e);
  }
});
