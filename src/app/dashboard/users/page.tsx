"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus } from "lucide-react";
import { toast } from "sonner";
import { RoleGuard, useSession } from "@/components/session-provider";
import { PageHeader } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDoctors } from "@/hooks/use-clinic";
import { ALL_ROLES, ROLE_LABELS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { formatDate, getErrorMessage, unwrap } from "@/lib/utils";
import { createUserSchema, type CreateUserInput } from "@/lib/validations";
import type { Profile, Role } from "@/types";

export default function UsersPage() {
  return (
    <RoleGuard roles={["admin"]}>
      <UsersContent />
    </RoleGuard>
  );
}

function UsersContent() {
  const supabase = createClient();
  const qc = useQueryClient();
  const { profile: me } = useSession();
  const [roleFilter, setRoleFilter] = useState<"" | Role>("");
  const [openCreate, setOpenCreate] = useState(false);

  const { data: users = [], isLoading } = useQuery({
    queryKey: ["users", roleFilter],
    queryFn: async () => {
      let q = supabase.from("profiles").select("*").order("created_at", { ascending: false }).limit(200);
      if (roleFilter) q = q.eq("role", roleFilter);
      return unwrap<Profile[]>(await q);
    },
  });

  const update = useMutation({
    mutationFn: async ({ id, patch }: { id: string; patch: Partial<Pick<Profile, "role" | "is_active">> }) =>
      unwrap(await supabase.from("profiles").update(patch).eq("id", id).select().single()),
    onSuccess: () => {
      toast.success("Akun pengguna diperbarui");
      qc.invalidateQueries({ queryKey: ["users"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <div>
      <PageHeader title="Manajemen Pengguna" description="Kelola akun staf, multi-role, dan status aktif.">
        <Select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as Role | "")} className="w-40">
          <option value="">Semua role</option>
          {ALL_ROLES.map((r) => (
            <option key={r} value={r}>
              {ROLE_LABELS[r]}
            </option>
          ))}
        </Select>
        <Button onClick={() => setOpenCreate(true)}>
          <Plus /> Buat Akun Staf
        </Button>
      </PageHeader>

      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nama</TableHead>
                <TableHead>Email</TableHead>
                <TableHead>No. HP</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Terdaftar</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {users.length === 0 && <TableEmpty colSpan={7} loading={isLoading} text="Belum ada pengguna" />}
              {users.map((u) => {
                const isSelf = u.id === me.id;
                return (
                  <TableRow key={u.id}>
                    <TableCell className="font-medium">
                      {u.full_name} {isSelf && <Badge variant="outline">Anda</Badge>}
                    </TableCell>
                    <TableCell>{u.email ?? "-"}</TableCell>
                    <TableCell>{u.phone ?? "-"}</TableCell>
                    <TableCell>
                      <Select
                        className="h-8 w-36 text-xs"
                        disabled={isSelf || update.isPending}
                        value={u.role}
                        onChange={(e) => update.mutate({ id: u.id, patch: { role: e.target.value as Role } })}
                      >
                        {ALL_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </Select>
                    </TableCell>
                    <TableCell>
                      <Badge variant={u.is_active ? "default" : "secondary"}>{u.is_active ? "Aktif" : "Nonaktif"}</Badge>
                    </TableCell>
                    <TableCell>{formatDate(u.created_at)}</TableCell>
                    <TableCell className="text-right">
                      {!isSelf && (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={update.isPending}
                          onClick={() => update.mutate({ id: u.id, patch: { is_active: !u.is_active } })}
                        >
                          {u.is_active ? "Nonaktifkan" : "Aktifkan"}
                        </Button>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <CreateUserDialog open={openCreate} onOpenChange={setOpenCreate} />
    </div>
  );
}

function CreateUserDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const supabase = createClient();
  const qc = useQueryClient();
  const { data: doctors = [] } = useDoctors(undefined, false);
  const form = useForm<CreateUserInput>({
    resolver: zodResolver(createUserSchema),
    defaultValues: { full_name: "", email: "", password: "", role: "receptionist", phone: "", doctor_id: "" },
  });
  const errors = form.formState.errors;
  const role = form.watch("role");

  const mutation = useMutation({
    mutationFn: async (v: CreateUserInput) => {
      const { data, error } = await supabase.functions.invoke("admin-create-user", { body: v });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
    onSuccess: () => {
      toast.success("Akun staf berhasil dibuat");
      qc.invalidateQueries({ queryKey: ["users"] });
      qc.invalidateQueries({ queryKey: ["doctors"] });
      form.reset();
      onOpenChange(false);
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Buat Akun Staf</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <Field label="Nama lengkap" error={errors.full_name?.message}>
            <Input {...form.register("full_name")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Role" error={errors.role?.message}>
              <Select {...form.register("role")}>
                <option value="receptionist">Resepsionis</option>
                <option value="doctor">Dokter</option>
                <option value="admin">Administrator</option>
              </Select>
            </Field>
            <Field label="No. HP" error={errors.phone?.message}>
              <Input placeholder="08xxxxxxxxxx" {...form.register("phone")} />
            </Field>
          </div>
          {role === "doctor" && (
            <Field label="Hubungkan dengan data dokter (opsional)">
              <Select {...form.register("doctor_id")}>
                <option value="">Pilih dokter...</option>
                {doctors
                  .filter((d) => !d.profile_id)
                  .map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.full_name}
                    </option>
                  ))}
              </Select>
            </Field>
          )}
          <Field label="Email" error={errors.email?.message}>
            <Input type="email" {...form.register("email")} />
          </Field>
          <Field label="Password awal" error={errors.password?.message}>
            <Input type="password" {...form.register("password")} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="animate-spin" />} Buat Akun
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
