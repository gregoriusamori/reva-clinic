import type { NextRequest } from "next/server";
import { apiOk, handleApiError, parseBody, requireAuth } from "@/lib/api";
import { STAFF_ROLES } from "@/lib/constants";
import { queueStatusSchema } from "@/lib/validations";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase } = await requireAuth(request, STAFF_ROLES);
    const body = await parseBody(request, queueStatusSchema);
    const { data, error } = await supabase.from("queues").update({ status: body.status }).eq("id", id).select().single();
    if (error) throw error;
    return apiOk(data);
  } catch (e) {
    return handleApiError(e);
  }
}
