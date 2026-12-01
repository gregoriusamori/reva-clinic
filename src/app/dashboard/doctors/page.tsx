"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Edit, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/components/session-provider";
import { PageHeader } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDoctors, usePolis } from "@/hooks/use-clinic";
import { createClient } from "@/lib/supabase/client";
import { emptyToNull, getErrorMessage, unwrap } from "@/lib/utils";
import { doctorSchema, type DoctorInput } from "@/lib/validations";
import type { Doctor } from "@/types";

export default function DoctorsPage() {
  const supabase = createClient();
  const qc = useQueryClient();
  const { profile } = useSession();
  const isAdmin = profile.role === "admin";
  const [poliFilter, setPoliFilter] = useState("");
  const [editing, setEditing] = useState<Doctor | null>(null);
  const [open, setOpen] = useState(false);

  const { data: polis = [] } = usePolis(false);
  const { data: doctors = [], isLoading } = useDoctors(poliFilter || undefined, !isAdmin);

  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from("doctors").delete().eq("id", id)),
    onSuccess: () => {
      toast.success("Dokter dihapus");
      qc.invalidateQueries({ queryKey: ["doctors"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <div>
      <PageHeader title="Dokter" description="Daftar dokter klinik, spesialisasi, dan nomor STR.">
        <Select value={poliFilter} onChange={(e) => setPoliFilter(e.target.value)} className="w-44">
          <option value="">Semua poli</option>
          {polis.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        {isAdmin && (
          <Button
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus /> Tambah Dokter
          </Button>
        )}
      </PageHeader>

      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Nama Dokter</TableHead>
                <TableHead>Poli</TableHead>
                <TableHead>Spesialisasi</TableHead>
                <TableHead>No. STR</TableHead>
                <TableHead>Telepon</TableHead>
                <TableHead>Status</TableHead>
                {isAdmin && <TableHead className="text-right">Aksi</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {doctors.length === 0 && <TableEmpty colSpan={isAdmin ? 7 : 6} loading={isLoading} text="Belum ada data dokter" />}
              {doctors.map((d) => (
                <TableRow key={d.id}>
                  <TableCell className="font-medium">{d.full_name}</TableCell>
                  <TableCell>{d.polis?.name ?? "-"}</TableCell>
                  <TableCell>{d.specialization ?? "-"}</TableCell>
                  <TableCell className="font-mono text-xs">{d.license_number ?? "-"}</TableCell>
                  <TableCell>{d.phone ?? "-"}</TableCell>
                  <TableCell>
                    <Badge variant={d.is_active ? "default" : "secondary"}>{d.is_active ? "Aktif" : "Nonaktif"}</Badge>
                  </TableCell>
                  {isAdmin && (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditing(d);
                            setOpen(true);
                          }}
                        >
                          <Edit />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => confirm(`Hapus dokter ${d.full_name}?`) && remove.mutate(d.id)}
                        >
                          <Trash2 className="text-destructive" />
                        </Button>
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {isAdmin && <DoctorDialog open={open} onOpenChange={setOpen} doctor={editing} />}
    </div>
  );
}

function DoctorDialog({
  open,
  onOpenChange,
  doctor,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  doctor: Doctor | null;
}) {
  const supabase = createClient();
  const qc = useQueryClient();
  const { data: polis = [] } = usePolis(false);
  const form = useForm<DoctorInput>({
    resolver: zodResolver(doctorSchema),
    values: doctor
      ? {
          full_name: doctor.full_name,
          poli_id: doctor.poli_id,
          specialization: doctor.specialization ?? "",
          license_number: doctor.license_number ?? "",
          phone: doctor.phone ?? "",
          profile_id: doctor.profile_id ?? "",
          is_active: doctor.is_active,
        }
      : {
          full_name: "",
          poli_id: "",
          specialization: "",
          license_number: "",
          phone: "",
          profile_id: "",
          is_active: true,
        },
  });
  const errors = form.formState.errors;

  const mutation = useMutation({
    mutationFn: async (v: DoctorInput) => {
      const payload = emptyToNull({ ...v });
      if (doctor) {
        return unwrap(await supabase.from("doctors").update(payload).eq("id", doctor.id).select().single());
      }
      return unwrap(await supabase.from("doctors").insert(payload).select().single());
    },
    onSuccess: () => {
      toast.success(doctor ? "Data dokter diperbarui" : "Dokter ditambahkan");
      qc.invalidateQueries({ queryKey: ["doctors"] });
      onOpenChange(false);
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{doctor ? "Edit Dokter" : "Tambah Dokter"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <Field label="Nama lengkap & gelar" error={errors.full_name?.message}>
            <Input placeholder="dr. Andi Pratama" {...form.register("full_name")} />
          </Field>
          <Field label="Poli" error={errors.poli_id?.message}>
            <Select {...form.register("poli_id")}>
              <option value="">Pilih poli...</option>
              {polis.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Spesialisasi" error={errors.specialization?.message}>
              <Input placeholder="Dokter Umum" {...form.register("specialization")} />
            </Field>
            <Field label="No. STR" error={errors.license_number?.message}>
              <Input placeholder="STR-0001-2026" {...form.register("license_number")} />
            </Field>
          </div>
          <Field label="No. HP" error={errors.phone?.message}>
            <Input placeholder="0812xxxxxxxx" {...form.register("phone")} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-primary" {...form.register("is_active")} />
            Dokter aktif praktik
          </label>
          <DialogFooter>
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
