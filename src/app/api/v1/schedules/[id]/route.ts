import type { NextRequest } from "next/server";
import { z } from "zod";
import { apiOk, handleApiError, parseBody, requireAuth } from "@/lib/api";

const updateScheduleSchema = z.object({
  doctor_id: z.string().uuid().optional(),
  day_of_week: z.number().int().min(0).max(6).optional(),
  start_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
  end_time: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/).optional(),
  quota: z.number().int().min(1).optional(),
  is_active: z.boolean().optional(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase } = await requireAuth(request, ["admin"]);
    const body = await parseBody(request, updateScheduleSchema);
    const { data, error } = await supabase.from("schedules").update(body).eq("id", id).select().single();
    if (error) throw error;
    return apiOk(data);
  } catch (e) {
    return handleApiError(e);
  }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase } = await requireAuth(request, ["admin"]);
    const { error } = await supabase.from("schedules").delete().eq("id", id);
    if (error) throw error;
    return apiOk({ deleted: true });
  } catch (e) {
    return handleApiError(e);
  }
}
