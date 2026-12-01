"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Edit, Loader2, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { RoleGuard, useSession } from "@/components/session-provider";
import { PageHeader } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableEmpty, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { usePolis } from "@/hooks/use-clinic";
import { createClient } from "@/lib/supabase/client";
import { emptyToNull, getErrorMessage, unwrap } from "@/lib/utils";
import { poliSchema, type PoliInput } from "@/lib/validations";
import type { Poli } from "@/types";

export default function PolisPage() {
  return (
    <RoleGuard roles={["admin", "receptionist"]}>
      <PolisContent />
    </RoleGuard>
  );
}

function PolisContent() {
  const supabase = createClient();
  const qc = useQueryClient();
  const { profile } = useSession();
  const isAdmin = profile.role === "admin";
  const [editing, setEditing] = useState<Poli | null>(null);
  const [open, setOpen] = useState(false);

  const { data: polis = [], isLoading } = usePolis(false);

  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from("polis").delete().eq("id", id)),
    onSuccess: () => {
      toast.success("Poli dihapus");
      qc.invalidateQueries({ queryKey: ["polis"] });
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <div>
      <PageHeader title="Poli Klinik" description="Daftar layanan poli dan kode antrean.">
        {isAdmin && (
          <Button
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus /> Tambah Poli
          </Button>
        )}
      </PageHeader>

      <Card>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Kode</TableHead>
                <TableHead>Nama Poli</TableHead>
                <TableHead>Deskripsi</TableHead>
                <TableHead>Status</TableHead>
                {isAdmin && <TableHead className="text-right">Aksi</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {polis.length === 0 && <TableEmpty colSpan={isAdmin ? 5 : 4} loading={isLoading} text="Belum ada data poli" />}
              {polis.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-mono font-bold text-primary">{p.code}</TableCell>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell className="text-muted-foreground">{p.description ?? "-"}</TableCell>
                  <TableCell>
                    <Badge variant={p.is_active ? "default" : "secondary"}>{p.is_active ? "Aktif" : "Nonaktif"}</Badge>
                  </TableCell>
                  {isAdmin && (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditing(p);
                            setOpen(true);
                          }}
                        >
                          <Edit />
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => confirm(`Hapus ${p.name}?`) && remove.mutate(p.id)}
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

      {isAdmin && <PoliDialog open={open} onOpenChange={setOpen} poli={editing} />}
    </div>
  );
}

function PoliDialog({
  open,
  onOpenChange,
  poli,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  poli: Poli | null;
}) {
  const supabase = createClient();
  const qc = useQueryClient();
  const form = useForm<PoliInput>({
    resolver: zodResolver(poliSchema),
    values: poli
      ? { code: poli.code, name: poli.name, description: poli.description ?? "", is_active: poli.is_active }
      : { code: "", name: "", description: "", is_active: true },
  });
  const errors = form.formState.errors;

  const mutation = useMutation({
    mutationFn: async (v: PoliInput) => {
      const payload = emptyToNull({ ...v, code: v.code.toUpperCase() });
      if (poli) {
        return unwrap(await supabase.from("polis").update(payload).eq("id", poli.id).select().single());
      }
      return unwrap(await supabase.from("polis").insert(payload).select().single());
    },
    onSuccess: () => {
      toast.success(poli ? "Poli diperbarui" : "Poli ditambahkan");
      qc.invalidateQueries({ queryKey: ["polis"] });
      onOpenChange(false);
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{poli ? "Edit Poli" : "Tambah Poli"}</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Kode" error={errors.code?.message} hint="1-3 huruf kapital">
              <Input maxLength={3} placeholder="A" {...form.register("code")} />
            </Field>
            <Field label="Nama poli" error={errors.name?.message} className="sm:col-span-2">
              <Input placeholder="Poli Umum" {...form.register("name")} />
            </Field>
          </div>
          <Field label="Deskripsi" error={errors.description?.message}>
            <Textarea {...form.register("description")} />
          </Field>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="size-4 accent-primary" {...form.register("is_active")} />
            Poli aktif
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
