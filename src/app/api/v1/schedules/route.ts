import type { NextRequest } from "next/server";
import { apiOk, getApiClient, handleApiError, parseBody, requireAuth } from "@/lib/api";
import { scheduleSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  try {
    const supabase = await getApiClient(request);
    const poliId = request.nextUrl.searchParams.get("poli_id");
    const doctorId = request.nextUrl.searchParams.get("doctor_id");
    const day = request.nextUrl.searchParams.get("day");
    let q = supabase.from("v_doctor_schedules").select("*").order("day_of_week").order("start_time");
    if (poliId) q = q.eq("poli_id", poliId);
    if (doctorId) q = q.eq("doctor_id", doctorId);
    if (day !== null && day !== "") q = q.eq("day_of_week", Number(day));
    const { data, error } = await q;
    if (error) throw error;
    return apiOk(data);
  } catch (e) {
    return handleApiError(e);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase } = await requireAuth(request, ["admin"]);
    const body = await parseBody(request, scheduleSchema);
    const { data, error } = await supabase.from("schedules").insert(body).select().single();
    if (error) throw error;
    return apiOk(data, 201);
  } catch (e) {
    return handleApiError(e);
  }
}
