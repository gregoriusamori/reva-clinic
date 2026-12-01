import type { NextRequest } from "next/server";
import { z } from "zod";
import { apiOk, handleApiError, parseBody, requireAuth } from "@/lib/api";

const updateVisitSchema = z.object({
  complaint: z.string().trim().optional(),
  diagnosis: z.string().trim().optional(),
  treatment: z.string().trim().optional(),
  prescription: z.string().trim().optional(),
  notes: z.string().trim().optional(),
  vital_signs: z.record(z.string(), z.string()).optional(),
  status: z.enum(["ongoing", "completed"]).optional(),
});

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase } = await requireAuth(request);
    const { data, error } = await supabase.from("v_visit_report").select("*").eq("id", id).single();
    if (error) throw error;
    return apiOk(data);
  } catch (e) {
    return handleApiError(e);
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase } = await requireAuth(request, ["admin", "doctor"]);
    const body = await parseBody(request, updateVisitSchema);
    const { data, error } = await supabase.from("visits").update(body).eq("id", id).select().single();
    if (error) throw error;
    return apiOk(data);
  } catch (e) {
    return handleApiError(e);
  }
}
