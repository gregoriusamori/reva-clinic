"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, Eye, FileUp, Loader2, Paperclip, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/components/session-provider";
import { PageHeader, StatusBadge } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { usePolis } from "@/hooks/use-clinic";
import { VISIT_STATUS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { calcAge, formatDate, getErrorMessage, todayISO, unwrap } from "@/lib/utils";
import { visitSchema, type VisitInput } from "@/lib/validations";
import type { VisitRow, VisitStatus } from "@/types";

export default function VisitsPage() {
  return (
    <Suspense>
      <VisitsContent />
    </Suspense>
  );
}

function VisitsContent() {
  const supabase = createClient();
  const searchParams = useSearchParams();
  const queueParam = searchParams.get("queue");
  const { profile, patientId } = useSession();
  const isPatient = profile.role === "patient";
  const canExamine = profile.role === "admin" || profile.role === "doctor";

  const [date, setDate] = useState(isPatient ? "" : todayISO());
  const [poliId, setPoliId] = useState("");
  const [status, setStatus] = useState<"" | VisitStatus>("");
  const [selected, setSelected] = useState<VisitRow | null>(null);
  const [mode, setMode] = useState<"view" | "edit">("view");
  const { data: polis = [] } = usePolis(false);

  const { data: visits = [], isLoading } = useQuery({
    queryKey: ["visits", date, poliId, status, patientId, isPatient],
    queryFn: async () => {
      let q = supabase.from("v_visit_report").select("*").order("started_at", { ascending: false }).limit(200);
      if (date) q = q.eq("visit_date", date);
      if (poliId) q = q.eq("poli_id", poliId);
      if (status) q = q.eq("status", status);
      if (isPatient && patientId) q = q.eq("patient_id", patientId);
      return unwrap<VisitRow[]>(await q);
    },
  });

  // Jika dibuka dari antrean (/dashboard/visits?queue=<id>), langsung buka form pemeriksaan
  useEffect(() => {
    if (!queueParam || !canExamine) return;
    const match = visits.find((v) => v.queue_id === queueParam);
    if (match) {
      setSelected(match);
      setMode("edit");
    } else {
      supabase
        .from("v_visit_report")
        .select("*")
        .eq("queue_id", queueParam)
        .maybeSingle<VisitRow>()
        .then(({ data }) => {
          if (data) {
            setSelected(data);
            setMode("edit");
          }
        });
    }
  }, [queueParam, canExamine, visits, supabase]);

  return (
    <div>
      <PageHeader
        title={isPatient ? "Riwayat Kunjungan" : "Kunjungan Pasien"}
        description={isPatient ? "Lihat hasil pemeriksaan, diagnosa, dan resep Anda." : "Catatan anamnesa, diagnosa, tindakan, dan resep dokter."}
      >
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="w-40" />
        <Select value={poliId} onChange={(e) => setPoliId(e.target.value)} className="w-40">
          <option value="">Semua poli</option>
          {polis.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <Select value={status} onChange={(e) => setStatus(e.target.value as VisitStatus | "")} className="w-36">
          <option value="">Semua status</option>
          {(Object.keys(VISIT_STATUS) as VisitStatus[]).map((s) => (
            <option key={s} value={s}>
              {VISIT_STATUS[s].label}
            </option>
          ))}
        </Select>
      </PageHeader>

      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tanggal</TableHead>
                {!isPatient && <TableHead>Pasien</TableHead>}
                <TableHead>Poli / Dokter</TableHead>
                <TableHead>Diagnosa</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Aksi</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visits.length === 0 && <TableEmpty colSpan={isPatient ? 5 : 6} loading={isLoading} text="Belum ada data kunjungan" />}
              {visits.map((v) => (
                <TableRow key={v.id}>
                  <TableCell>
                    <p>{formatDate(v.visit_date)}</p>
                    {v.queue_code && <p className="font-mono text-xs text-muted-foreground">Antrean {v.queue_code}</p>}
                  </TableCell>
                  {!isPatient && (
                    <TableCell>
                      <p className="font-medium">{v.patient_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {v.medical_record_no} · {calcAge(v.birth_date)}
                      </p>
                    </TableCell>
                  )}
                  <TableCell>
                    <p>{v.poli_name}</p>
                    <p className="text-xs text-muted-foreground">{v.doctor_name ?? "-"}</p>
                  </TableCell>
                  <TableCell className="max-w-56 truncate" title={v.diagnosis ?? ""}>
                    {v.diagnosis ?? <span className="text-muted-foreground">Belum diisi</span>}
                  </TableCell>
                  <TableCell>
                    <StatusBadge kind="visit" status={v.status} />
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setSelected(v);
                          setMode("view");
                        }}
                      >
                        <Eye /> Detail
                      </Button>
                      {canExamine && (
                        <Button
                          size="sm"
                          variant={v.status === "ongoing" ? "default" : "outline"}
                          onClick={() => {
                            setSelected(v);
                            setMode("edit");
                          }}
                        >
                          <Stethoscope /> {v.status === "ongoing" ? "Periksa" : "Edit"}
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

      {selected && mode === "edit" && (
        <VisitExamDialog visit={selected} onClose={() => setSelected(null)} />
      )}
      {selected && mode === "view" && (
        <VisitDetailDialog visit={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}

function VisitExamDialog({ visit, onClose }: { visit: VisitRow; onClose: () => void }) {
  const supabase = createClient();
  const qc = useQueryClient();
  const [uploading, setUploading] = useState(false);
  const [attachments, setAttachments] = useState<string[]>(visit.attachments ?? []);

  const form = useForm<VisitInput>({
    resolver: zodResolver(visitSchema),
    defaultValues: {
      complaint: visit.complaint ?? "",
      diagnosis: visit.diagnosis ?? "",
      treatment: visit.treatment ?? "",
      prescription: visit.prescription ?? "",
      notes: visit.notes ?? "",
      blood_pressure: visit.vital_signs?.blood_pressure ?? "",
      temperature: visit.vital_signs?.temperature ?? "",
      pulse: visit.vital_signs?.pulse ?? "",
      weight: visit.vital_signs?.weight ?? "",
    },
  });
  const errors = form.formState.errors;

  async function handleUpload(files: FileList | null) {
    if (!files?.length) return;
    setUploading(true);
    try {
      const uploaded: string[] = [];
      for (const file of Array.from(files)) {
        const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `${visit.patient_id}/${visit.id}/${Date.now()}_${cleanName}`;
        const { error } = await supabase.storage.from("medical-files").upload(path, file);
        if (error) throw error;
        uploaded.push(path);
      }
      setAttachments((prev) => [...prev, ...uploaded]);
      toast.success("Berkas medis diunggah");
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setUploading(false);
    }
  }

  async function saveVisit(v: VisitInput, finish: boolean) {
    const payload = {
      complaint: v.complaint || null,
      diagnosis: v.diagnosis,
      treatment: v.treatment || null,
      prescription: v.prescription || null,
      notes: v.notes || null,
      vital_signs: {
        blood_pressure: v.blood_pressure || undefined,
        temperature: v.temperature || undefined,
        pulse: v.pulse || undefined,
        weight: v.weight || undefined,
      },
      attachments,
      ...(finish ? { status: "completed" as const } : {}),
    };
    return unwrap(await supabase.from("visits").update(payload).eq("id", visit.id).select().single());
  }

  const mutation = useMutation({
    mutationFn: ({ values, finish }: { values: VisitInput; finish: boolean }) => saveVisit(values, finish),
    onSuccess: (_, vars) => {
      toast.success(vars.finish ? "Pemeriksaan selesai" : "Catatan pemeriksaan disimpan");
      qc.invalidateQueries({ queryKey: ["visits"] });
      qc.invalidateQueries({ queryKey: ["queues"] });
      onClose();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Pemeriksaan · {visit.patient_name}</DialogTitle>
          <p className="text-xs text-muted-foreground">
            {visit.medical_record_no} · {visit.poli_name} · {calcAge(visit.birth_date)}
          </p>
        </DialogHeader>
        <form className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Field label="Tensi (mmHg)">
              <Input placeholder="120/80" {...form.register("blood_pressure")} />
            </Field>
            <Field label="Suhu (°C)">
              <Input placeholder="36.5" {...form.register("temperature")} />
            </Field>
            <Field label="Nadi (bpm)">
              <Input placeholder="80" {...form.register("pulse")} />
            </Field>
            <Field label="BB (kg)">
              <Input placeholder="65" {...form.register("weight")} />
            </Field>
          </div>
          <Field label="Keluhan">
            <Textarea {...form.register("complaint")} />
          </Field>
          <Field label="Diagnosa" error={errors.diagnosis?.message}>
            <Textarea {...form.register("diagnosis")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Tindakan">
              <Textarea {...form.register("treatment")} />
            </Field>
            <Field label="Resep obat">
              <Textarea {...form.register("prescription")} />
            </Field>
          </div>
          <Field label="Catatan dokter">
            <Textarea {...form.register("notes")} />
          </Field>
          <Field label="Lampiran medis (Lab / Rontgen)">
            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border px-3 py-1.5 text-xs font-medium hover:bg-accent">
                <FileUp className="size-4" /> {uploading ? "Mengunggah..." : "Pilih berkas"}
                <input type="file" multiple className="hidden" disabled={uploading} onChange={(e) => handleUpload(e.target.files)} />
              </label>
              <span className="text-xs text-muted-foreground">{attachments.length} file terlampir</span>
            </div>
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              Tutup
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={mutation.isPending}
              onClick={form.handleSubmit((values) => mutation.mutate({ values, finish: false }))}
            >
              Simpan Draf
            </Button>
            <Button
              type="button"
              disabled={mutation.isPending}
              onClick={form.handleSubmit((values) => mutation.mutate({ values, finish: true }))}
            >
              {mutation.isPending ? <Loader2 className="animate-spin" /> : <CheckCircle2 />} Selesaikan Pemeriksaan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function VisitDetailDialog({ visit, onClose }: { visit: VisitRow; onClose: () => void }) {
  const supabase = createClient();

  async function openAttachment(path: string) {
    const { data, error } = await supabase.storage.from("medical-files").createSignedUrl(path, 60);
    if (error || !data) {
      toast.error(getErrorMessage(error));
      return;
    }
    window.open(data.signedUrl, "_blank", "noopener,noreferrer");
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Detail Kunjungan</DialogTitle>
          <p className="text-xs text-muted-foreground">
            {formatDate(visit.visit_date)} · {visit.poli_name} · {visit.doctor_name ?? "-"}
          </p>
        </DialogHeader>
        <div className="space-y-3 text-sm">
          <div className="flex items-center justify-between rounded-md bg-muted/50 p-3">
            <div>
              <p className="font-medium">{visit.patient_name}</p>
              <p className="text-xs text-muted-foreground">{visit.medical_record_no}</p>
            </div>
            <StatusBadge kind="visit" status={visit.status} />
          </div>
          {visit.vital_signs && Object.values(visit.vital_signs).some(Boolean) && (
            <div className="grid grid-cols-2 gap-2 rounded-md border p-3 text-xs sm:grid-cols-4">
              <div>Tensi: <b>{visit.vital_signs.blood_pressure ?? "-"}</b></div>
              <div>Suhu: <b>{visit.vital_signs.temperature ?? "-"} °C</b></div>
              <div>Nadi: <b>{visit.vital_signs.pulse ?? "-"} bpm</b></div>
              <div>BB: <b>{visit.vital_signs.weight ?? "-"} kg</b></div>
            </div>
          )}
          <DetailRow label="Keluhan" value={visit.complaint} />
          <DetailRow label="Diagnosa" value={visit.diagnosis} />
          <DetailRow label="Tindakan" value={visit.treatment} />
          <DetailRow label="Resep" value={visit.prescription} />
          <DetailRow label="Catatan" value={visit.notes} />
          {visit.attachments?.length > 0 && (
            <div>
              <p className="mb-1 text-xs font-medium text-muted-foreground">Lampiran</p>
              <div className="flex flex-wrap gap-2">
                {visit.attachments.map((path) => (
                  <Button key={path} size="sm" variant="outline" onClick={() => openAttachment(path)}>
                    <Paperclip /> {path.split("/").pop()}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Tutup
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function DetailRow({ label, value }: { label: string; value: string | null }) {
  return (
    <div>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="whitespace-pre-wrap">{value || "-"}</p>
    </div>
  );
}
