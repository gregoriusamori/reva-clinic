"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Printer } from "lucide-react";
import { RoleGuard } from "@/components/session-provider";
import { PageHeader, StatusBadge } from "@/components/shared";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useDoctors, usePolis } from "@/hooks/use-clinic";
import { VISIT_STATUS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { downloadCSV, formatDate, todayISO, unwrap } from "@/lib/utils";
import type { VisitRow } from "@/types";

export default function ReportsPage() {
  return (
    <RoleGuard roles={["admin"]}>
      <ReportsContent />
    </RoleGuard>
  );
}

function ReportsContent() {
  const supabase = createClient();
  const [from, setFrom] = useState(todayISO(-6));
  const [to, setTo] = useState(todayISO());
  const [poliId, setPoliId] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const { data: polis = [] } = usePolis(false);
  const { data: doctors = [] } = useDoctors(poliId || undefined, false);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["reports", "visits", from, to, poliId, doctorId],
    queryFn: async () => {
      let q = supabase
        .from("v_visit_report")
        .select("*")
        .gte("visit_date", from)
        .lte("visit_date", to)
        .order("visit_date", { ascending: false })
        .order("started_at", { ascending: false })
        .limit(500);
      if (poliId) q = q.eq("poli_id", poliId);
      if (doctorId) q = q.eq("doctor_id", doctorId);
      return unwrap<VisitRow[]>(await q);
    },
  });

  function exportCsv() {
    downloadCSV(
      `laporan-kunjungan-${from}_${to}.csv`,
      rows.map((r) => ({
        Tanggal: r.visit_date,
        No_Antrean: r.queue_code ?? "",
        No_RM: r.medical_record_no,
        Pasien: r.patient_name,
        Poli: r.poli_name,
        Dokter: r.doctor_name ?? "",
        Keluhan: r.complaint ?? "",
        Diagnosa: r.diagnosis ?? "",
        Tindakan: r.treatment ?? "",
        Resep: r.prescription ?? "",
        Status: VISIT_STATUS[r.status].label,
      })),
    );
    supabase.rpc("log_event", {
      p_action: "export_report",
      p_description: `Export CSV laporan kunjungan ${from} s/d ${to} (${rows.length} baris)`,
    });
  }

  return (
    <div>
      <PageHeader title="Laporan Kunjungan" description="Rekap data pemeriksaan pasien dengan cetak & export CSV.">
        <Input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="w-36" />
        <Input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="w-36" />
        <Select
          value={poliId}
          onChange={(e) => {
            setPoliId(e.target.value);
            setDoctorId("");
          }}
          className="w-36"
        >
          <option value="">Semua poli</option>
          {polis.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </Select>
        <Select value={doctorId} onChange={(e) => setDoctorId(e.target.value)} className="w-44">
          <option value="">Semua dokter</option>
          {doctors.map((d) => (
            <option key={d.id} value={d.id}>
              {d.full_name}
            </option>
          ))}
        </Select>
        <Button variant="outline" onClick={exportCsv} disabled={rows.length === 0}>
          <Download /> CSV
        </Button>
        <Button onClick={() => window.print()} disabled={rows.length === 0}>
          <Printer /> Cetak
        </Button>
      </PageHeader>

      <Card>
        <CardHeader>
          <CardTitle>REVA CLINIC · Laporan Kunjungan Pasien</CardTitle>
          <CardDescription>
            Periode {formatDate(from)} – {formatDate(to)} · Total {rows.length} kunjungan
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Tanggal</TableHead>
                <TableHead>No. RM</TableHead>
                <TableHead>Pasien</TableHead>
                <TableHead>Poli</TableHead>
                <TableHead>Dokter</TableHead>
                <TableHead>Diagnosa</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.length === 0 && <TableEmpty colSpan={7} loading={isLoading} text="Tidak ada data kunjungan pada periode ini" />}
              {rows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>{formatDate(r.visit_date)}</TableCell>
                  <TableCell className="font-mono text-xs">{r.medical_record_no}</TableCell>
                  <TableCell className="font-medium">{r.patient_name}</TableCell>
                  <TableCell>{r.poli_name}</TableCell>
                  <TableCell>{r.doctor_name ?? "-"}</TableCell>
                  <TableCell>{r.diagnosis ?? "-"}</TableCell>
                  <TableCell>
                    <StatusBadge kind="visit" status={r.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
