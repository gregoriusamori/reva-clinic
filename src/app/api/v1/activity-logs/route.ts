import type { NextRequest } from "next/server";
import { apiOk, handleApiError, requireAuth } from "@/lib/api";

export async function GET(request: NextRequest) {
  try {
    const { supabase } = await requireAuth(request, ["admin"]);
    const table = request.nextUrl.searchParams.get("table");
    const action = request.nextUrl.searchParams.get("action");
    let q = supabase.from("v_activity_logs").select("*").order("created_at", { ascending: false }).limit(200);
    if (table) q = q.eq("table_name", table);
    if (action) q = q.eq("action", action);
    const { data, error } = await q;
    if (error) throw error;
    return apiOk(data);
  } catch (e) {
    return handleApiError(e);
  }
}
