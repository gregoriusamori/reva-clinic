import type { NextRequest } from "next/server";
import { z } from "zod";
import { apiOk, handleApiError, parseBody, requireAuth } from "@/lib/api";

const markReadSchema = z.object({
  id: z.string().uuid().optional(),
  all: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    const { supabase } = await requireAuth(request);
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100);
    if (error) throw error;
    return apiOk(data);
  } catch (e) {
    return handleApiError(e);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const { supabase, user } = await requireAuth(request);
    const body = await parseBody(request, markReadSchema);
    if (body.all) {
      const { error } = await supabase.from("notifications").update({ is_read: true }).eq("user_id", user.id).eq("is_read", false);
      if (error) throw error;
      return apiOk({ updated: true });
    }
    if (body.id) {
      const { data, error } = await supabase
        .from("notifications")
        .update({ is_read: true })
        .eq("id", body.id)
        .eq("user_id", user.id)
        .select()
        .single();
      if (error) throw error;
      return apiOk(data);
    }
    return apiOk({ updated: false });
  } catch (e) {
    return handleApiError(e);
  }
}
