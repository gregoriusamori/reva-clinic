import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import type { ZodSchema } from "zod";
import { createClient as createServerClient } from "@/lib/supabase/server";
import type { Profile, Role } from "@/types";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public details?: unknown,
  ) {
    super(message);
  }
}

export function apiOk<T>(data: T, status = 200) {
  return NextResponse.json({ data }, { status });
}

export function apiError(message: string, status = 400, details?: unknown) {
  return NextResponse.json({ error: message, ...(details ? { details } : {}) }, { status });
}

export function handleApiError(e: unknown) {
  if (e instanceof ApiError) return apiError(e.message, e.status, e.details);
  if (e && typeof e === "object" && "message" in e) {
    const err = e as { message: string; code?: string };
    const status = err.code === "PGRST116" ? 404 : err.code === "42501" ? 403 : 400;
    return apiError(err.message, status);
  }
  return apiError("Internal server error", 500);
}

/**
 * Buat Supabase client dari header `Authorization: Bearer <token>` jika tersedia,
 * atau fallback ke session cookie browser. Tetap mematuhi RLS PostgreSQL.
 */
export async function getApiClient(request: NextRequest): Promise<SupabaseClient> {
  const auth = request.headers.get("authorization");
  if (auth?.startsWith("Bearer ")) {
    return createSupabaseClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        global: { headers: { Authorization: auth } },
        auth: { persistSession: false, autoRefreshToken: false },
      },
    );
  }
  return createServerClient();
}

export async function requireAuth(request: NextRequest, roles?: Role[]) {
  const supabase = await getApiClient(request);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new ApiError(401, "Unauthorized");

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single<Profile>();

  if (error || !profile || !profile.is_active) throw new ApiError(403, "Akun tidak aktif atau tidak ditemukan");
  if (roles && !roles.includes(profile.role)) throw new ApiError(403, "Anda tidak memiliki akses ke endpoint ini");

  return { supabase, user, profile };
}

export async function parseBody<T>(request: NextRequest, schema: ZodSchema<T>): Promise<T> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    throw new ApiError(400, "Body JSON tidak valid");
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    throw new ApiError(422, "Validasi gagal", parsed.error.flatten().fieldErrors);
  }
  return parsed.data;
}
