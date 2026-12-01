"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Eye } from "lucide-react";
import { RoleGuard } from "@/components/session-provider";
import { PageHeader } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ROLE_LABELS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { formatDateTime, unwrap } from "@/lib/utils";
import type { ActivityLog } from "@/types";

const TABLES = ["patients", "queues", "bookings", "visits", "doctors", "polis", "schedules", "profiles", "notifications"];

export default function ActivityLogsPage() {
  return (
    <RoleGuard roles={["admin"]}>
      <ActivityLogsContent />
    </RoleGuard>
  );
}

function ActivityLogsContent() {
  const supabase = createClient();
  const [tableFilter, setTableFilter] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [detail, setDetail] = useState<ActivityLog | null>(null);

  const { data: logs = [], isLoading } = useQuery({
    queryKey: ["activity-logs", tableFilter, actionFilter],
    queryFn: async () => {
      let q = supabase.from("v_activity_logs").select("*").order("created_at", { ascending: false }).limit(200);
      if (tableFilter) q = q.eq("table_name", tableFilter);
      if (actionFilter) q = q.eq("action", actionFilter);
      return unwrap<ActivityLog[]>(await q);
    },
  });

  return (
    <div>
      <PageHeader title="Activity Log" description="Rekam jejak seluruh aktivitas dan perubahan data sistem.">
        <Select value={tableFilter} onChange={(e) => setTableFilter(e.target.value)} className="w-40">
          <option value="">Semua tabel</option>
          {TABLES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </Select>
        <Select value={actionFilter} onChange={(e) => setActionFilter(e.target.value)} className="w-40">
          <option value="">Semua aksi</option>
          <option value="insert">insert</option>
          <option value="update">update</option>
          <option value="delete">delete</option>
          <option value="login">login</option>
          <option value="logout">logout</option>
          <option value="export_report">export_report</option>
        </Select>
      </PageHeader>

      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Waktu</TableHead>
                <TableHead>Pengguna</TableHead>
                <TableHead>Aksi</TableHead>
                <TableHead>Tabel</TableHead>
                <TableHead>Keterangan / ID</TableHead>
                <TableHead className="text-right">Detail</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {logs.length === 0 && <TableEmpty colSpan={6} loading={isLoading} text="Belum ada aktivitas tercatat" />}
              {logs.map((l) => (
                <TableRow key={l.id}>
                  <TableCell className="whitespace-nowrap text-xs">{formatDateTime(l.created_at)}</TableCell>
                  <TableCell>
                    <p className="text-sm font-medium">{l.user_name ?? "Sistem"}</p>
                    {l.user_role && <p className="text-xs text-muted-foreground">{ROLE_LABELS[l.user_role]}</p>}
                  </TableCell>
                  <TableCell>
                    <Badge variant={l.action === "delete" ? "destructive" : "outline"}>{l.action}</Badge>
                  </TableCell>
                  <TableCell className="font-mono text-xs">{l.table_name ?? "-"}</TableCell>
                  <TableCell className="max-w-72 truncate text-xs text-muted-foreground">
                    {l.description ?? l.record_id ?? "-"}
                  </TableCell>
                  <TableCell className="text-right">
                    {(l.old_data || l.new_data) && (
                      <Button size="sm" variant="ghost" onClick={() => setDetail(l)}>
                        <Eye />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {detail && (
        <Dialog open onOpenChange={(o) => !o && setDetail(null)}>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                Detail Log #{detail.id} ({detail.action} · {detail.table_name})
              </DialogTitle>
            </DialogHeader>
            <div className="grid gap-4 text-xs sm:grid-cols-2">
              <div>
                <p className="mb-1 font-semibold text-muted-foreground">Data Lama</p>
                <pre className="max-h-80 overflow-auto rounded-md bg-muted p-3">
                  {detail.old_data ? JSON.stringify(detail.old_data, null, 2) : "-"}
                </pre>
              </div>
              <div>
                <p className="mb-1 font-semibold text-muted-foreground">Data Baru</p>
                <pre className="max-h-80 overflow-auto rounded-md bg-muted p-3">
                  {detail.new_data ? JSON.stringify(detail.new_data, null, 2) : "-"}
                </pre>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
