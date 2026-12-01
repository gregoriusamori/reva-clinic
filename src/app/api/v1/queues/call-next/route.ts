import type { NextRequest } from "next/server";
import { z } from "zod";
import { apiOk, handleApiError, parseBody, requireAuth } from "@/lib/api";
import { STAFF_ROLES } from "@/lib/constants";

const callNextSchema = z.object({ poli_id: z.string().uuid("poli_id tidak valid") });

export async function POST(request: NextRequest) {
  try {
    const { supabase } = await requireAuth(request, STAFF_ROLES);
    const body = await parseBody(request, callNextSchema);
    const { data, error } = await supabase.rpc("call_next_queue", { p_poli_id: body.poli_id });
    if (error) throw error;
    return apiOk(data);
  } catch (e) {
    return handleApiError(e);
  }
}
