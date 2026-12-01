import type { NextRequest } from "next/server";
import { apiOk, handleApiError, parseBody, requireAuth } from "@/lib/api";
import { emptyToNull } from "@/lib/utils";
import { patientSchema } from "@/lib/validations";

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase } = await requireAuth(request);
    const { data, error } = await supabase.from("patients").select("*").eq("id", id).single();
    if (error) throw error;
    return apiOk(data);
  } catch (e) {
    return handleApiError(e);
  }
}

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { supabase } = await requireAuth(request);
    const body = await parseBody(request, patientSchema.partial());
    const { data, error } = await supabase.from("patients").update(emptyToNull(body)).eq("id", id).select().single();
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
    const { error } = await supabase.from("patients").delete().eq("id", id);
    if (error) throw error;
    return apiOk({ deleted: true });
  } catch (e) {
    return handleApiError(e);
  }
}
