"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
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
import { DAYS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { formatTime, getErrorMessage, unwrap } from "@/lib/utils";
import { scheduleSchema, type ScheduleInput } from "@/lib/validations";
import type { DoctorSchedule } from "@/types";

export default function SchedulesPage() {
  const supabase = createClient();
  const qc = useQueryClient();
  const { profile } = useSession();
  const isAdmin = profile.role === "admin";
  const [poliId, setPoliId] = useState("");
  const [dayFilter, setDayFilter] = useState("");
  const [editing, setEditing] = useState<DoctorSchedule | null>(null);
  const [open, setOpen] = useState(false);
  const { data: polis = [] } = usePolis(false);

  const { data: schedules = [], isLoading } = useQuery({
    queryKey: ["schedules", poliId, dayFilter, isAdmin],
    queryFn: async () => {
      let q = supabase.from("v_doctor_schedules").select("*").order("day_of_week").order("start_time");
      if (!isAdmin) q = q.eq("is_active", true).eq("doctor_active", true);
      if (poliId) q = q.eq("poli_id", poliId);
      if (dayFilter !== "") q = q.eq("day_of_week", Number(dayFilter));
      return unwrap<DoctorSchedule[]>(await q);
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from("schedules").delete().eq("id", id)),
    onSuccess: () => {
      toast.success("Jadwal dihapus");
      qc.invalidateQueries({ queryKey: ["schedules"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <div>
      <PageHeader title="Jadwal Praktik" description="Jadwal praktik dokter per hari beserta kuota pasien.">
        <Select value={poliId} onChange={(e) => setPoliId(e.target.value)} className="w-40">
          <option value="">Semua poli</option>
          {polis.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <Select value={dayFilter} onChange={(e) => setDayFilter(e.target.value)} className="w-36">
          <option value="">Semua hari</option>
          {DAYS.map((d, i) => (
            <option key={i} value={i}>
              {d}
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
            <Plus /> Tambah Jadwal
          </Button>
        )}
      </PageHeader>

      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Hari</TableHead>
                <TableHead>Jam Praktik</TableHead>
                <TableHead>Dokter</TableHead>
                <TableHead>Poli</TableHead>
                <TableHead>Kuota</TableHead>
                <TableHead>Status</TableHead>
                {isAdmin && <TableHead className="text-right">Aksi</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {schedules.length === 0 && <TableEmpty colSpan={isAdmin ? 7 : 6} loading={isLoading} text="Belum ada jadwal praktik" />}
              {schedules.map((s) => (
                <TableRow key={s.id}>
                  <TableCell className="font-medium">{DAYS[s.day_of_week]}</TableCell>
                  <TableCell className="font-mono text-xs">
                    {formatTime(s.start_time)} - {formatTime(s.end_time)}
                  </TableCell>
                  <TableCell>
                    <p className="font-medium">{s.doctor_name}</p>
                    <p className="text-xs text-muted-foreground">{s.specialization ?? "-"}</p>
                  </TableCell>
                  <TableCell>{s.poli_name}</TableCell>
                  <TableCell>{s.quota} pasien</TableCell>
                  <TableCell>
                    <Badge variant={s.is_active ? "default" : "secondary"}>{s.is_active ? "Aktif" : "Nonaktif"}</Badge>
                  </TableCell>
                  {isAdmin && (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditing(s);
                            setOpen(true);
                          }}
                        >
                          <Edit />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => confirm(`Hapus jadwal ${s.doctor_name} (${DAYS[s.day_of_week]})?`) && remove.mutate(s.id)}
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

      {isAdmin && <ScheduleDialog open={open} onOpenChange={setOpen} schedule={editing} />}
    </div>
  );
}

function ScheduleDialog({
  open,
  onOpenChange,
  schedule,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  schedule: DoctorSchedule | null;
}) {
  const supabase = createClient();
  const qc = useQueryClient();
  const { data: doctors = [] } = useDoctors(undefined, false);
  const form = useForm<ScheduleInput>({
    resolver: zodResolver(scheduleSchema),
    values: schedule
      ? {
          doctor_id: schedule.doctor_id,
          day_of_week: schedule.day_of_week,
          start_time: formatTime(schedule.start_time),
          end_time: formatTime(schedule.end_time),
          quota: schedule.quota,
          is_active: schedule.is_active,
        }
      : { doctor_id: "", day_of_week: 1, start_time: "08:00", end_time: "12:00", quota: 20, is_active: true },
  });
  const errors = form.formState.errors;

  const mutation = useMutation({
    mutationFn: async (v: ScheduleInput) => {
      if (schedule) {
        return unwrap(await supabase.from("schedules").update(v).eq("id", schedule.id).select().single());
      }
      return unwrap(await supabase.from("schedules").insert(v).select().single());
    },
    onSuccess: () => {
      toast.success(schedule ? "Jadwal diperbarui" : "Jadwal ditambahkan");
      qc.invalidateQueries({ queryKey: ["schedules"] });
      onOpenChange(false);
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{schedule ? "Edit Jadwal Praktik" : "Tambah Jadwal Praktik"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <Field label="Dokter" error={errors.doctor_id?.message}>
            <Select {...form.register("doctor_id")}>
              <option value="">Pilih dokter...</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name} ({d.polis?.name ?? "-"})
                </option>
              ))}
            </Select>
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Hari" error={errors.day_of_week?.message}>
              <Select {...form.register("day_of_week", { valueAsNumber: true })}>
                {DAYS.map((d, i) => (
                  <option key={i} value={i}>
                    {d}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Kuota pasien" error={errors.quota?.message}>
              <Input type="number" min={1} {...form.register("quota", { valueAsNumber: true })} />
            </Field>
            <Field label="Jam mulai" error={errors.start_time?.message}>
              <Input type="time" {...form.register("start_time")} />
            </Field>
            <Field label="Jam selesai" error={errors.end_time?.message}>
              <Input type="time" {...form.register("end_time")} />
            </Field>
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-primary" {...form.register("is_active")} />
            Jadwal aktif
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
