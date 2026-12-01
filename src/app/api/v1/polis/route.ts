import type { NextRequest } from "next/server";
import { apiOk, getApiClient, handleApiError, parseBody, requireAuth } from "@/lib/api";
import { emptyToNull } from "@/lib/utils";
import { poliSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  try {
    const supabase = await getApiClient(request);
    const active = request.nextUrl.searchParams.get("active");
    let q = supabase.from("polis").select("*").order("code");
    if (active === "true") q = q.eq("is_active", true);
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
    const body = await parseBody(request, poliSchema);
    const { data, error } = await supabase
      .from("polis")
      .insert(emptyToNull({ ...body, code: body.code.toUpperCase() }))
      .select()
      .single();
    if (error) throw error;
    return apiOk(data, 201);
  } catch (e) {
    return handleApiError(e);
  }
}
