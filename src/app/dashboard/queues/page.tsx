"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Ban, Check, Loader2, Megaphone, Play, Plus, SkipForward, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import { PatientPicker } from "@/components/patient-picker";
import { useSession } from "@/components/session-provider";
import { PageHeader, StatusBadge } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDoctors, usePolis, useRealtime } from "@/hooks/use-clinic";
import { QUEUE_STATUS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { cn, formatClock, getErrorMessage, todayISO, unwrap } from "@/lib/utils";
import { takeQueueSchema, type TakeQueueInput } from "@/lib/validations";
import type { Queue, QueueBoardItem, QueueRow, QueueStatus } from "@/types";

export default function QueuesPage() {
  const { profile } = useSession();
  return profile.role === "patient" ? <PatientQueueView /> : <StaffQueueView />;
}

// ======================================================================
// STAF (admin / resepsionis / dokter)
// ======================================================================
function StaffQueueView() {
  const supabase = createClient();
  const qc = useQueryClient();
  const { profile } = useSession();
  const today = todayISO();
  const [poliId, setPoliId] = useState("");
  const [statusFilter, setStatusFilter] = useState<"" | QueueStatus>("");
  const [openTake, setOpenTake] = useState(false);
  const { data: polis = [] } = usePolis();
  const canRegister = profile.role === "admin" || profile.role === "receptionist";

  const { data: queues = [], isLoading } = useQuery({
    queryKey: ["queues", "staff", today, poliId],
    queryFn: async () => {
      let q = supabase.from("v_queue_board").select("*").eq("queue_date", today).order("queue_number");
      if (poliId) q = q.eq("poli_id", poliId);
      return unwrap<QueueRow[]>(await q);
    },
  });
  useRealtime("queues", ["queues"]);

  const invalidate = () => qc.invalidateQueries({ queryKey: ["queues"] });

  const callNext = useMutation({
    mutationFn: async (pid: string) => unwrap<Queue>(await supabase.rpc("call_next_queue", { p_poli_id: pid })),
    onSuccess: (q) => {
      toast.success(`Memanggil antrean ${q.queue_code}`);
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: QueueStatus }) =>
      unwrap<Queue>(await supabase.from("queues").update({ status }).eq("id", id).select().single()),
    onSuccess: (q) => {
      toast.success(`Antrean ${q.queue_code}: ${QUEUE_STATUS[q.status].label}`);
      invalidate();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const counts = queues.reduce<Record<string, number>>((acc, q) => {
    acc[q.status] = (acc[q.status] ?? 0) + 1;
    return acc;
  }, {});
  const filtered = statusFilter ? queues.filter((q) => q.status === statusFilter) : queues;

  return (
    <div>
      <PageHeader title="Antrean Digital" description="Kelola antrean pasien hari ini secara real-time.">
        <Select value={poliId} onChange={(e) => setPoliId(e.target.value)} className="w-44">
          <option value="">Semua poli</option>
          {polis.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <Button
          variant="secondary"
          disabled={!poliId || callNext.isPending}
          title={!poliId ? "Pilih poli terlebih dahulu" : undefined}
          onClick={() => callNext.mutate(poliId)}
        >
          <Megaphone /> Panggil Berikutnya
        </Button>
        {canRegister && (
          <Button onClick={() => setOpenTake(true)}>
            <Plus /> Ambil Antrean
          </Button>
        )}
      </PageHeader>

      <div className="mb-4 flex flex-wrap gap-2">
        <FilterChip active={statusFilter === ""} onClick={() => setStatusFilter("")} label={`Semua (${queues.length})`} />
        {(Object.keys(QUEUE_STATUS) as QueueStatus[]).map((s) => (
          <FilterChip
            key={s}
            active={statusFilter === s}
            onClick={() => setStatusFilter(s)}
            label={`${QUEUE_STATUS[s].label} (${counts[s] ?? 0})`}
          />
        ))}
      </div>

      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>No.</TableHead>
                <TableHead>Pasien</TableHead>
                <TableHead>Poli</TableHead>
                <TableHead>Dokter</TableHead>
                <TableHead>Ambil</TableHead>
                <TableHead>Dipanggil</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && <TableEmpty colSpan={8} loading={isLoading} text="Belum ada antrean" />}
              {filtered.map((q) => (
                <TableRow key={q.id} className={cn(q.status === "called" && "bg-blue-50/60")}>
                  <TableCell className="font-mono text-base font-bold">{q.queue_code}</TableCell>
                  <TableCell>
                    <p className="font-medium">{q.patient_name}</p>
                    <p className="text-xs text-muted-foreground">{q.medical_record_no}</p>
                  </TableCell>
                  <TableCell>{q.poli_name}</TableCell>
                  <TableCell>{q.doctor_name ?? "-"}</TableCell>
                  <TableCell>{formatClock(q.created_at)}</TableCell>
                  <TableCell>{q.called_at ? formatClock(q.called_at) : "-"}</TableCell>
                  <TableCell>
                    <StatusBadge kind="queue" status={q.status} />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      {(q.status === "waiting" || q.status === "skipped") && (
                        <Button size="sm" variant="outline" onClick={() => setStatus.mutate({ id: q.id, status: "called" })}>
                          <Megaphone /> Panggil
                        </Button>
                      )}
                      {q.status === "called" && (
                        <Button size="sm" onClick={() => setStatus.mutate({ id: q.id, status: "in_progress" })}>
                          <Play /> Layani
                        </Button>
                      )}
                      {q.status === "in_progress" && (
                        <>
                          <Button size="sm" variant="outline" asChild>
                            <Link href={`/dashboard/visits?queue=${q.id}`}>
                              <Stethoscope /> Periksa
                            </Link>
                          </Button>
                          <Button size="sm" onClick={() => setStatus.mutate({ id: q.id, status: "done" })}>
                            <Check /> Selesai
                          </Button>
                        </>
                      )}
                      {(q.status === "waiting" || q.status === "called") && (
                        <Button size="sm" variant="ghost" title="Lewati" onClick={() => setStatus.mutate({ id: q.id, status: "skipped" })}>
                          <SkipForward />
                        </Button>
                      )}
                      {canRegister && (q.status === "waiting" || q.status === "skipped") && (
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Batalkan"
                          onClick={() => confirm(`Batalkan antrean ${q.queue_code}?`) && setStatus.mutate({ id: q.id, status: "cancelled" })}
                        >
                          <Ban />
                        </Button>
                      )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <TakeQueueDialog open={openTake} onOpenChange={setOpenTake} />
    </div>
  );
}

function FilterChip({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        active ? "border-primary bg-primary text-white" : "bg-background hover:bg-accent",
      )}
    >
      {label}
    </button>
  );
}

function TakeQueueDialog({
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
  const { data: polis = [] } = usePolis();
  const form = useForm<TakeQueueInput>({
    resolver: zodResolver(takeQueueSchema),
    defaultValues: { patient_id: patientId ?? "", poli_id: "", doctor_id: "" },
  });
  const poliId = form.watch("poli_id");
  const { data: doctors = [] } = useDoctors(poliId || undefined);
  const errors = form.formState.errors;

  const mutation = useMutation({
    mutationFn: async (v: TakeQueueInput) =>
      unwrap<Queue>(
        await supabase.rpc("take_queue", {
          p_patient_id: v.patient_id,
          p_poli_id: v.poli_id,
          p_doctor_id: v.doctor_id || null,
        }),
      ),
    onSuccess: (q) => {
      toast.success(`Nomor antrean ${q.queue_code} berhasil dibuat`);
      qc.invalidateQueries({ queryKey: ["queues"] });
      form.reset({ patient_id: patientId ?? "", poli_id: "", doctor_id: "" });
      onOpenChange(false);
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ambil Nomor Antrean</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          {!patientId && (
            <Field label="Pasien" error={errors.patient_id?.message}>
              <PatientPicker
                value={form.watch("patient_id")}
                invalid={!!errors.patient_id}
                onChange={(id) => form.setValue("patient_id", id, { shouldValidate: true })}
              />
            </Field>
          )}
          <Field label="Poli" error={errors.poli_id?.message}>
            <Select {...form.register("poli_id")}>
              <option value="">Pilih poli...</option>
              {polis.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.code} - {p.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Dokter (opsional)">
            <Select {...form.register("doctor_id")} disabled={!poliId}>
              <option value="">Dokter yang bertugas</option>
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.full_name}
                </option>
              ))}
            </Select>
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="animate-spin" />} Ambil Antrean
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// ======================================================================
// PASIEN
// ======================================================================
function PatientQueueView() {
  const supabase = createClient();
  const { patientId } = useSession();
  const today = todayISO();
  const [openTake, setOpenTake] = useState(false);

  const { data: board = [] } = useQuery({
    queryKey: ["queues", "board"],
    queryFn: async () => unwrap<QueueBoardItem[]>(await supabase.rpc("get_queue_board")),
  });

  const { data: mine = [], isLoading } = useQuery({
    queryKey: ["queues", "mine-detail", today],
    enabled: !!patientId,
    queryFn: async () => {
      const rows = unwrap<QueueRow[]>(
        await supabase.from("v_queue_board").select("*").eq("queue_date", today).eq("patient_id", patientId!).order("created_at"),
      );
      return Promise.all(
        rows.map(async (r) => {
          if (r.status !== "waiting") return { ...r, ahead: 0 };
          const { count } = await supabase
            .from("queues")
            .select("id", { count: "exact", head: true })
            .eq("poli_id", r.poli_id)
            .eq("queue_date", today)
            .eq("status", "waiting")
            .lt("queue_number", r.queue_number);
          return { ...r, ahead: count ?? 0 };
        }),
      );
    },
  });
  useRealtime("queues", ["queues"]);

  if (!patientId) {
    return <p className="text-sm text-muted-foreground">Akun Anda belum terhubung dengan data pasien. Hubungi resepsionis.</p>;
  }

  return (
    <div>
      <PageHeader title="Antrean Saya" description="Ambil nomor antrean dan pantau panggilan secara real-time.">
        <Button onClick={() => setOpenTake(true)}>
          <Plus /> Ambil Antrean
        </Button>
      </PageHeader>

      <div className="grid gap-4 md:grid-cols-2">
        {isLoading && <p className="text-sm text-muted-foreground">Memuat...</p>}
        {!isLoading && mine.length === 0 && (
          <Card className="md:col-span-2">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              Anda belum memiliki antrean hari ini.
            </CardContent>
          </Card>
        )}
        {mine.map((q) => {
          const b = board.find((x) => x.poli_id === q.poli_id);
          return (
            <Card key={q.id} className={cn(q.status === "called" && "border-blue-400 ring-2 ring-blue-200")}>
              <CardHeader>
                <CardDescription>{q.poli_name}</CardDescription>
                <CardTitle className="font-mono text-5xl font-black text-primary">{q.queue_code}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <StatusBadge kind="queue" status={q.status} />
                {q.status === "called" && <p className="font-semibold text-blue-700">Nomor Anda dipanggil! Silakan menuju {q.poli_name}.</p>}
                {q.status === "waiting" && <p>Masih ada <b>{q.ahead}</b> antrean sebelum Anda.</p>}
                <p className="text-muted-foreground">Sedang dipanggil: <b>{b?.current_code ?? "-"}</b></p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <h2 className="mt-8 mb-3 text-lg font-semibold">Papan Antrean</h2>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {board.map((b) => (
          <Card key={b.poli_id}>
            <CardContent className="text-center">
              <p className="text-sm text-muted-foreground">{b.poli_name}</p>
              <p className="my-2 font-mono text-4xl font-black">{b.current_code ?? "-"}</p>
              <p className="text-xs text-muted-foreground">{b.waiting_count} menunggu</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <TakeQueueDialog open={openTake} onOpenChange={setOpenTake} patientId={patientId} />
    </div>
  );
}
