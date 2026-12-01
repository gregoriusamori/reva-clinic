"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Edit, Loader2, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { RoleGuard, useSession } from "@/components/session-provider";
import { PageHeader } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDebounce } from "@/hooks/use-clinic";
import { STAFF_ROLES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { calcAge, emptyToNull, formatDate, getErrorMessage, sanitizeSearch, unwrap } from "@/lib/utils";
import { patientSchema, type PatientInput } from "@/lib/validations";
import type { Patient } from "@/types";

export default function PatientsPage() {
  return (
    <RoleGuard roles={STAFF_ROLES}>
      <PatientsContent />
    </RoleGuard>
  );
}

function PatientsContent() {
  const supabase = createClient();
  const qc = useQueryClient();
  const { profile } = useSession();
  const canEdit = profile.role === "admin" || profile.role === "receptionist";
  const isAdmin = profile.role === "admin";
  const [search, setSearch] = useState("");
  const debounced = useDebounce(search);
  const [editing, setEditing] = useState<Patient | null>(null);
  const [open, setOpen] = useState(false);

  const { data: patients = [], isLoading } = useQuery({
    queryKey: ["patients", debounced],
    queryFn: async () => {
      let q = supabase.from("patients").select("*").order("created_at", { ascending: false }).limit(200);
      const t = sanitizeSearch(debounced);
      if (t) q = q.or(`full_name.ilike.%${t}%,medical_record_no.ilike.%${t}%,nik.ilike.%${t}%,phone.ilike.%${t}%`);
      return unwrap<Patient[]>(await q);
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from("patients").delete().eq("id", id)),
    onSuccess: () => {
      toast.success("Data pasien dihapus");
      qc.invalidateQueries({ queryKey: ["patients"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <div>
      <PageHeader title="Data Pasien" description="Kelola registrasi pasien dan nomor rekam medis.">
        <div className="relative w-64">
          <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-muted-foreground" />
          <Input className="pl-9" placeholder="Cari nama, RM, NIK, HP..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        {canEdit && (
          <Button
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus /> Registrasi Pasien
          </Button>
        )}
      </PageHeader>

      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>No. RM</TableHead>
                <TableHead>Nama Lengkap</TableHead>
                <TableHead>NIK</TableHead>
                <TableHead>L/P · Umur</TableHead>
                <TableHead>Gol. Darah</TableHead>
                <TableHead>No. HP</TableHead>
                <TableHead>Terdaftar</TableHead>
                {canEdit && <TableHead className="text-right">Aksi</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {patients.length === 0 && <TableEmpty colSpan={canEdit ? 8 : 7} loading={isLoading} text="Belum ada data pasien" />}
              {patients.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono text-xs font-semibold">{p.medical_record_no}</TableCell>
                  <TableCell>
                    <p className="font-medium">{p.full_name}</p>
                    {p.allergies && <p className="text-xs text-rose-600">Alergi: {p.allergies}</p>}
                  </TableCell>
                  <TableCell className="font-mono text-xs">{p.nik ?? "-"}</TableCell>
                  <TableCell>
                    {p.gender === "male" ? "L" : p.gender === "female" ? "P" : "-"} · {calcAge(p.birth_date)}
                  </TableCell>
                  <TableCell>{p.blood_type ?? "-"}</TableCell>
                  <TableCell>{p.phone ?? "-"}</TableCell>
                  <TableCell>{formatDate(p.created_at)}</TableCell>
                  {canEdit && (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Edit"
                          onClick={() => {
                            setEditing(p);
                            setOpen(true);
                          }}
                        >
                          <Edit />
                        </Button>
                        {isAdmin && (
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Hapus"
                            onClick={() => confirm(`Hapus pasien ${p.full_name}?`) && remove.mutate(p.id)}
                          >
                            <Trash2 className="text-destructive" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <PatientDialog open={open} onOpenChange={setOpen} patient={editing} />
    </div>
  );
}

function PatientDialog({
  open,
  onOpenChange,
  patient,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  patient: Patient | null;
}) {
  const supabase = createClient();
  const qc = useQueryClient();
  const form = useForm<PatientInput>({
    resolver: zodResolver(patientSchema),
    values: patient
      ? {
          full_name: patient.full_name,
          nik: patient.nik ?? "",
          gender: patient.gender ?? "male",
          birth_date: patient.birth_date ?? "",
          phone: patient.phone ?? "",
          address: patient.address ?? "",
          blood_type: patient.blood_type ?? "",
          allergies: patient.allergies ?? "",
        }
      : {
          full_name: "",
          nik: "",
          gender: "male",
          birth_date: "",
          phone: "",
          address: "",
          blood_type: "",
          allergies: "",
        },
  });
  const errors = form.formState.errors;

  const mutation = useMutation({
    mutationFn: async (v: PatientInput) => {
      const payload = emptyToNull({ ...v });
      if (patient) {
        return unwrap(await supabase.from("patients").update(payload).eq("id", patient.id).select().single());
      }
      return unwrap(await supabase.from("patients").insert(payload).select().single());
    },
    onSuccess: () => {
      toast.success(patient ? "Data pasien diperbarui" : "Pasien berhasil didaftarkan");
      qc.invalidateQueries({ queryKey: ["patients"] });
      onOpenChange(false);
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>{patient ? "Edit Data Pasien" : "Registrasi Pasien Baru"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama lengkap" error={errors.full_name?.message} className="sm:col-span-2">
            <Input {...form.register("full_name")} />
          </Field>
          <Field label="NIK" error={errors.nik?.message}>
            <Input inputMode="numeric" maxLength={16} placeholder="16 digit angka" {...form.register("nik")} />
          </Field>
          <Field label="No. HP" error={errors.phone?.message}>
            <Input inputMode="tel" placeholder="08xxxxxxxxxx" {...form.register("phone")} />
          </Field>
          <Field label="Jenis kelamin" error={errors.gender?.message}>
            <Select {...form.register("gender")}>
              <option value="male">Laki-laki</option>
              <option value="female">Perempuan</option>
            </Select>
          </Field>
          <Field label="Tanggal lahir" error={errors.birth_date?.message}>
            <Input type="date" {...form.register("birth_date")} />
          </Field>
          <Field label="Golongan darah" error={errors.blood_type?.message}>
            <Select {...form.register("blood_type")}>
              <option value="">Tidak diketahui</option>
              <option value="A">A</option>
              <option value="B">B</option>
              <option value="AB">AB</option>
              <option value="O">O</option>
            </Select>
          </Field>
          <Field label="Alergi (opsional)" error={errors.allergies?.message}>
            <Input placeholder="Contoh: Penisilin, debu" {...form.register("allergies")} />
          </Field>
          <Field label="Alamat" error={errors.address?.message} className="sm:col-span-2">
            <Textarea {...form.register("address")} />
          </Field>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="animate-spin" />} Simpan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
