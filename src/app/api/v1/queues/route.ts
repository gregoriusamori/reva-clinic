import type { NextRequest } from "next/server";
import { apiOk, getApiClient, handleApiError, parseBody, requireAuth } from "@/lib/api";
import { todayISO } from "@/lib/utils";
import { takeQueueSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  try {
    const supabase = await getApiClient(request);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      // Publik hanya boleh melihat ringkasan papan antrean tanpa data identitas pasien
      const { data, error } = await supabase.rpc("get_queue_board");
      if (error) throw error;
      return apiOk(data);
    }

    const date = request.nextUrl.searchParams.get("date") ?? todayISO();
    const poliId = request.nextUrl.searchParams.get("poli_id");
    let q = supabase.from("v_queue_board").select("*").eq("queue_date", date).order("queue_number");
    if (poliId) q = q.eq("poli_id", poliId);
    const { data, error } = await q;
    if (error) throw error;
    return apiOk(data);
  } catch (e) {
    return handleApiError(e);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase } = await requireAuth(request);
    const body = await parseBody(request, takeQueueSchema);
    const { data, error } = await supabase.rpc("take_queue", {
      p_patient_id: body.patient_id,
      p_poli_id: body.poli_id,
      p_doctor_id: body.doctor_id || null,
    });
    if (error) throw error;
    return apiOk(data, 201);
  } catch (e) {
    return handleApiError(e);
  }
}
