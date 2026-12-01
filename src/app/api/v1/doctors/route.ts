import type { NextRequest } from "next/server";
import { apiOk, getApiClient, handleApiError, parseBody, requireAuth } from "@/lib/api";
import { emptyToNull } from "@/lib/utils";
import { doctorSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  try {
    const supabase = await getApiClient(request);
    const poliId = request.nextUrl.searchParams.get("poli_id");
    let q = supabase.from("doctors").select("*, polis(id, code, name)").order("full_name");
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
    const { supabase } = await requireAuth(request, ["admin"]);
    const body = await parseBody(request, doctorSchema);
    const { data, error } = await supabase.from("doctors").insert(emptyToNull(body)).select().single();
    if (error) throw error;
    return apiOk(data, 201);
  } catch (e) {
    return handleApiError(e);
  }
}
