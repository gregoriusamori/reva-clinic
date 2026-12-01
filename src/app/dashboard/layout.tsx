import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { ProfileProvider } from "@/components/session-provider";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/types";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: patient }, { data: doctor }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single<Profile>(),
    supabase.from("patients").select("id").eq("profile_id", user.id).maybeSingle<{ id: string }>(),
    supabase.from("doctors").select("id").eq("profile_id", user.id).maybeSingle<{ id: string }>(),
  ]);

  if (!profile) redirect("/login?error=profile");
  if (!profile.is_active) redirect("/login?error=inactive");

  return (
    <ProfileProvider value={{ profile, patientId: patient?.id ?? null, doctorId: doctor?.id ?? null }}>
      <DashboardShell>{children}</DashboardShell>
    </ProfileProvider>
  );
}
