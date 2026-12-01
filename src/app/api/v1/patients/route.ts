import type { NextRequest } from "next/server";
import { apiOk, handleApiError, parseBody, requireAuth } from "@/lib/api";
import { STAFF_ROLES } from "@/lib/constants";
import { emptyToNull, sanitizeSearch } from "@/lib/utils";
import { patientSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  try {
    const { supabase } = await requireAuth(request, STAFF_ROLES);
    const search = sanitizeSearch(request.nextUrl.searchParams.get("search") ?? "");
    let q = supabase.from("patients").select("*").order("created_at", { ascending: false }).limit(200);
    if (search) q = q.or(`full_name.ilike.%${search}%,medical_record_no.ilike.%${search}%,nik.ilike.%${search}%`);
    const { data, error } = await q;
    if (error) throw error;
    return apiOk(data);
  } catch (e) {
    return handleApiError(e);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase } = await requireAuth(request, ["admin", "receptionist"]);
    const body = await parseBody(request, patientSchema);
    const { data, error } = await supabase.from("patients").insert(emptyToNull(body)).select().single();
    if (error) throw error;
    return apiOk(data, 201);
  } catch (e) {
    return handleApiError(e);
  }
}
