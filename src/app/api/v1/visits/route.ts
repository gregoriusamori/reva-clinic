import type { NextRequest } from "next/server";
import { z } from "zod";
import { apiOk, handleApiError, parseBody, requireAuth } from "@/lib/api";
import { emptyToNull } from "@/lib/utils";

const createVisitSchema = z.object({
  patient_id: z.string().uuid(),
  poli_id: z.string().uuid(),
  doctor_id: z.string().uuid().optional().or(z.literal("")),
  complaint: z.string().trim().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const { supabase } = await requireAuth(request);
    const date = request.nextUrl.searchParams.get("date");
    const patientId = request.nextUrl.searchParams.get("patient_id");
    let q = supabase.from("v_visit_report").select("*").order("started_at", { ascending: false }).limit(200);
    if (date) q = q.eq("visit_date", date);
    if (patientId) q = q.eq("patient_id", patientId);
    const { data, error } = await q;
    if (error) throw error;
    return apiOk(data);
  } catch (e) {
    return handleApiError(e);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase } = await requireAuth(request, ["admin", "doctor"]);
    const body = await parseBody(request, createVisitSchema);
    const { data, error } = await supabase.from("visits").insert(emptyToNull(body)).select().single();
    if (error) throw error;
    return apiOk(data, 201);
  } catch (e) {
    return handleApiError(e);
  }
}
