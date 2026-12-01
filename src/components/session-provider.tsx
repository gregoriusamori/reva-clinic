"use client";

import { createContext, useContext } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { ShieldAlert } from "lucide-react";
import type { Profile, Role } from "@/types";

export interface SessionContext {
  profile: Profile;
  patientId: string | null;
  doctorId: string | null;
}

const ProfileContext = createContext<SessionContext | null>(null);

export function ProfileProvider({ value, children }: { value: SessionContext; children: React.ReactNode }) {
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useSession(): SessionContext {
  const ctx = useContext(ProfileContext);
  if (!ctx) throw new Error("useSession harus dipakai di dalam ProfileProvider");
  return ctx;
}

export function useHasRole(...roles: Role[]): boolean {
  return roles.includes(useSession().profile.role);
}

/** Tampilkan children hanya untuk role tertentu. */
export function RoleGuard({ roles, children }: { roles: Role[]; children: React.ReactNode }) {
  const { profile } = useSession();
  if (!roles.includes(profile.role)) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <ShieldAlert className="size-10 text-destructive" />
          <p className="font-medium">Akses ditolak</p>
          <p className="text-sm text-muted-foreground">Anda tidak memiliki hak akses ke halaman ini.</p>
        </CardContent>
      </Card>
    );
  }
  return <>{children}</>;
}
