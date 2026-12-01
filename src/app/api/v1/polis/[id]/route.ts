import type { NextRequest } from "next/server";
import { apiOk, handleApiError, parseBody, requireAuth } from "@/lib/api";
import { emptyToNull } from "@/lib/utils";
import { poliSchema } from "@/lib/validations";

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase } = await requireAuth(request, ["admin"]);
    const body = await parseBody(request, poliSchema.partial());
    const payload = emptyToNull({ ...body, ...(body.code ? { code: body.code.toUpperCase() } : {}) });
    const { data, error } = await supabase.from("polis").update(payload).eq("id", id).select().single();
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
    const { error } = await supabase.from("polis").delete().eq("id", id);
    if (error) throw error;
    return apiOk({ deleted: true });
  } catch (e) {
    return handleApiError(e);
  }
}
