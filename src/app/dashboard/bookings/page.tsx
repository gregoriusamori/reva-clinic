"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Ban, Check, Loader2, LogIn, Plus } from "lucide-react";
import { toast } from "sonner";
import { PatientPicker } from "@/components/patient-picker";
import { useSession } from "@/components/session-provider";
import { PageHeader, StatusBadge } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDoctors, usePolis, useRealtime } from "@/hooks/use-clinic";
import { BOOKING_STATUS, DAYS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { dayOfWeek, emptyToNull, formatDate, formatTime, getErrorMessage, todayISO, unwrap } from "@/lib/utils";
import { bookingSchema, type BookingInput } from "@/lib/validations";
import type { BookingRow, BookingStatus, Queue, Schedule } from "@/types";

export default function BookingsPage() {
  const supabase = createClient();
  const qc = useQueryClient();
  const { profile, patientId } = useSession();
  const isPatient = profile.role === "patient";
  const canManage = profile.role === "admin" || profile.role === "receptionist";
  const [date, setDate] = useState(isPatient ? "" : todayISO());
  const [status, setStatus] = useState<"" | BookingStatus>("");
  const [open, setOpen] = useState(false);

  const { data: bookings = [], isLoading } = useQuery({
    queryKey: ["bookings", "list", date, status, patientId, isPatient],
    queryFn: async () => {
      let q = supabase.from("v_booking_list").select("*").order("visit_date", { ascending: !isPatient }).order("created_at");
      if (date) q = q.eq("visit_date", date);
      if (status) q = q.eq("status", status);
      if (isPatient && patientId) q = q.eq("patient_id", patientId);
      return unwrap<BookingRow[]>(await q.limit(200));
    },
  });
  useRealtime("bookings", ["bookings"]);

  const update = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: BookingStatus }) =>
      unwrap(await supabase.from("bookings").update({ status }).eq("id", id).select().single()),
    onSuccess: () => {
      toast.success("Status booking diperbarui");
      qc.invalidateQueries({ queryKey: ["bookings"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const checkIn = useMutation({
    mutationFn: async (id: string) => unwrap<Queue>(await supabase.rpc("check_in_booking", { p_booking_id: id })),
    onSuccess: (q) => {
      toast.success(`Check-in berhasil. Nomor antrean: ${q.queue_code}`);
      qc.invalidateQueries({ queryKey: ["bookings"] });
      qc.invalidateQueries({ queryKey: ["queues"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const today = todayISO();

  return (
    <div>
      <PageHeader
        title={isPatient ? "Booking Saya" : "Booking Kunjungan"}
        description={isPatient ? "Reservasi jadwal kunjungan ke dokter." : "Kelola reservasi kunjungan pasien."}
      >
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-40" />
        <Select value={status} onChange={(e) => setStatus(e.target.value as BookingStatus | "")} className="w-48">
          <option value="">Semua status</option>
          {(Object.keys(BOOKING_STATUS) as BookingStatus[]).map((s) => (
            <option key={s} value={s}>
              {BOOKING_STATUS[s].label}
            </option>
          ))}
        </Select>
        {(canManage || isPatient) && (
          <Button onClick={() => setOpen(true)}>
            <Plus /> Booking Baru
          </Button>
        )}
      </PageHeader>

      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kode</TableHead>
                {!isPatient && <TableHead>Pasien</TableHead>}
                <TableHead>Tanggal</TableHead>
                <TableHead>Poli / Dokter</TableHead>
                <TableHead>Keluhan</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {bookings.length === 0 && <TableEmpty colSpan={7} loading={isLoading} text="Belum ada booking" />}
              {bookings.map((b) => {
                const active = b.status === "pending" || b.status === "confirmed";
                return (
                  <TableRow key={b.id}>
                    <TableCell className="font-mono text-xs">{b.booking_code}</TableCell>
                    {!isPatient && (
                      <TableCell>
                        <p className="font-medium">{b.patient_name}</p>
                        <p className="text-xs text-muted-foreground">
                          {b.medical_record_no} {b.patient_phone && `· ${b.patient_phone}`}
                        </p>
                      </TableCell>
                    )}
                    <TableCell>
                      <p>{formatDate(b.visit_date, { weekday: "short", day: "2-digit", month: "short", year: "numeric" })}</p>
                      {b.start_time && (
                        <p className="text-xs text-muted-foreground">
                          {formatTime(b.start_time)} - {formatTime(b.end_time)}
                        </p>
                      )}
                    </TableCell>
                    <TableCell>
                      <p>{b.poli_name}</p>
                      <p className="text-xs text-muted-foreground">{b.doctor_name ?? "Dokter bertugas"}</p>
                    </TableCell>
                    <TableCell className="max-w-48 truncate" title={b.complaint ?? ""}>
                      {b.complaint ?? "-"}
                    </TableCell>
                    <TableCell>
                      <StatusBadge kind="booking" status={b.status} />
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        {canManage && b.status === "pending" && (
                          <Button size="sm" variant="outline" onClick={() => update.mutate({ id: b.id, status: "confirmed" })}>
                            <Check /> Konfirmasi
                          </Button>
                        )}
                        {active && b.visit_date === today && (canManage || isPatient) && (
                          <Button size="sm" onClick={() => checkIn.mutate(b.id)} disabled={checkIn.isPending}>
                            <LogIn /> Check-in
                          </Button>
                        )}
                        {active && (canManage || (isPatient && b.status === "pending")) && (
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Batalkan"
                            onClick={() => confirm(`Batalkan booking ${b.booking_code}?`) && update.mutate({ id: b.id, status: "cancelled" })}
                          >
                            <Ban />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <BookingDialog open={open} onOpenChange={setOpen} patientId={isPatient ? (patientId ?? undefined) : undefined} />
    </div>
  );
}

function BookingDialog({
  open,
  onOpenChange,
  patientId,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  patientId?: string;
}) {
  const supabase = createClient();
  const qc = useQueryClient();
  const defaults: BookingInput = {
    patient_id: patientId ?? "",
    poli_id: "",
    doctor_id: "",
    schedule_id: "",
    visit_date: todayISO(1),
    complaint: "",
  };
  const form = useForm<BookingInput>({ resolver: zodResolver(bookingSchema), defaultValues: defaults });
  const errors = form.formState.errors;
  const [poliId, doctorId, visitDate] = form.watch(["poli_id", "doctor_id", "visit_date"]);
  const { data: polis = [] } = usePolis();
  const { data: doctors = [] } = useDoctors(poliId || undefined);
  const dow = visitDate ? dayOfWeek(visitDate) : -1;

  const { data: schedules = [] } = useQuery({
    queryKey: ["schedules", "for-booking", doctorId, dow],
    enabled: !!doctorId && dow >= 0,
    queryFn: async () =>
      unwrap<Schedule[]>(
        await supabase.from("schedules").select("*").eq("doctor_id", doctorId!).eq("day_of_week", dow).eq("is_active", true).order("start_time"),
      ),
  });

  const mutation = useMutation({
    mutationFn: async (v: BookingInput) => {
      const payload = emptyToNull({ ...v, status: "pending" });
      return unwrap<{ booking_code: string }>(await supabase.from("bookings").insert(payload).select("booking_code").single());
    },
    onSuccess: (b) => {
      toast.success(`Booking ${b.booking_code} berhasil dibuat`);
      qc.invalidateQueries({ queryKey: ["bookings"] });
      form.reset(defaults);
      onOpenChange(false);
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Booking Kunjungan</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="grid gap-4 sm:grid-cols-2">
          {!patientId && (
            <Field label="Pasien" error={errors.patient_id?.message} className="sm:col-span-2">
              <PatientPicker
                value={form.watch("patient_id")}
                invalid={!!errors.patient_id}
                onChange={(id) => form.setValue("patient_id", id, { shouldValidate: true })}
              />
            </Field>
          )}
          <Field label="Tanggal kunjungan" error={errors.visit_date?.message}>
            <Input type="date" min={todayISO()} {...form.register("visit_date")} />
          </Field>
          <Field label="Poli" error={errors.poli_id?.message}>
            <Select
              {...form.register("poli_id", {
                onChange: () => {
                  form.setValue("doctor_id", "");
                  form.setValue("schedule_id", "");
                },
              })}
            >
              <option value="">Pilih poli...</option>
              {polis.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Dokter (opsional)">
            <Select {...form.register("doctor_id", { onChange: () => form.setValue("schedule_id", "") })} disabled={!poliId}>
              <option value="">Dokter yang bertugas</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Jadwal praktik"
            hint={doctorId && schedules.length === 0 ? `Tidak ada jadwal hari ${DAYS[dow] ?? "-"}` : undefined}
          >
            <Select {...form.register("schedule_id")} disabled={!doctorId || schedules.length === 0}>
              <option value="">Pilih jadwal...</option>
              {schedules.map((s) => (
                <option key={s.id} value={s.id}>
                  {DAYS[s.day_of_week]} {formatTime(s.start_time)}-{formatTime(s.end_time)} (kuota {s.quota})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Keluhan" className="sm:col-span-2">
            <Textarea placeholder="Ceritakan keluhan Anda secara singkat" {...form.register("complaint")} />
          </Field>
          <DialogFooter className="sm:col-span-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="animate-spin" />} Simpan Booking
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
