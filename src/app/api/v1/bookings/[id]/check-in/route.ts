import type { NextRequest } from "next/server";
import { apiOk, handleApiError, requireAuth } from "@/lib/api";

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase } = await requireAuth(request);
    const { data, error } = await supabase.rpc("check_in_booking", { p_booking_id: id });
    if (error) throw error;
    return apiOk(data);
  } catch (e) {
    return handleApiError(e);
  }
}
