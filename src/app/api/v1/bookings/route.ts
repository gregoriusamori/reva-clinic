import type { NextRequest } from "next/server";
import { apiOk, handleApiError, parseBody, requireAuth } from "@/lib/api";
import { emptyToNull } from "@/lib/utils";
import { bookingSchema } from "@/lib/validations";

export async function GET(request: NextRequest) {
  try {
    const { supabase } = await requireAuth(request);
    const date = request.nextUrl.searchParams.get("date");
    const status = request.nextUrl.searchParams.get("status");
    let q = supabase.from("v_booking_list").select("*").order("visit_date", { ascending: false }).limit(200);
    if (date) q = q.eq("visit_date", date);
    if (status) q = q.eq("status", status);
    const { data, error } = await q;
    if (error) throw error;
    return apiOk(data);
  } catch (e) {
    return handleApiError(e);
  }
}

export async function POST(request: NextRequest) {
  try {
    const { supabase } = await requireAuth(request);
    const body = await parseBody(request, bookingSchema);
    const { data, error } = await supabase
      .from("bookings")
      .insert(emptyToNull({ ...body, status: "pending" }))
      .select()
      .single();
    if (error) throw error;
    return apiOk(data, 201);
  } catch (e) {
    return handleApiError(e);
  }
}
