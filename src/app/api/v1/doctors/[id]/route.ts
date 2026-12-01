import type { NextRequest } from "next/server";
import { apiOk, handleApiError, parseBody, requireAuth } from "@/lib/api";
import { emptyToNull } from "@/lib/utils";
import { doctorSchema } from "@/lib/validations";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase } = await requireAuth(request, ["admin"]);
    const body = await parseBody(request, doctorSchema.partial());
    const { data, error } = await supabase.from("doctors").update(emptyToNull(body)).eq("id", id).select().single();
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
    const { error } = await supabase.from("doctors").delete().eq("id", id);
    if (error) throw error;
    return apiOk({ deleted: true });
  } catch (e) {
    return handleApiError(e);
  }
}
