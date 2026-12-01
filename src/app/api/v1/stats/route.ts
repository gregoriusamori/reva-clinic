import type { NextRequest } from "next/server";
import { apiOk, handleApiError, requireAuth } from "@/lib/api";
import { STAFF_ROLES } from "@/lib/constants";
import { todayISO } from "@/lib/utils";

export async function GET(request: NextRequest) {
  try {
    const { supabase } = await requireAuth(request, STAFF_ROLES);
    const from = request.nextUrl.searchParams.get("from") ?? todayISO(-13);
    const to = request.nextUrl.searchParams.get("to") ?? todayISO();

    const [summaryRes, visitsRes, polisRes] = await Promise.all([
      supabase.from("v_dashboard_summary").select("*").single(),
      supabase.rpc("get_visit_stats", { p_from: from, p_to: to }),
      supabase.rpc("get_poli_stats", { p_from: from, p_to: to }),
    ]);

    if (summaryRes.error) throw summaryRes.error;
    if (visitsRes.error) throw visitsRes.error;
    if (polisRes.error) throw polisRes.error;

    return apiOk({
      summary: summaryRes.data,
      visit_stats: visitsRes.data,
      poli_stats: polisRes.data,
    });
  } catch (e) {
    return handleApiError(e);
  }
}
