"use client";

import { useState } from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Bell, CheckCheck, Loader2, Send, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/components/session-provider";
import { PageHeader } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { useRealtime } from "@/hooks/use-clinic";
import { createClient } from "@/lib/supabase/client";
import { cn, formatDateTime, getErrorMessage, unwrap } from "@/lib/utils";
import { broadcastSchema, type BroadcastInput } from "@/lib/validations";
import type { AppNotification } from "@/types";

export default function NotificationsPage() {
  const supabase = createClient();
  const qc = useQueryClient();
  const { profile } = useSession();
  const canBroadcast = profile.role === "admin" || profile.role === "receptionist";
  const [openSend, setOpenSend] = useState(false);

  const { data: items = [], isLoading } = useQuery({
    queryKey: ["notifications", "list"],
    queryFn: async () =>
      unwrap<AppNotification[]>(
        await supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(100),
      ),
  });
  useRealtime("notifications", ["notifications"], `user_id=eq.${profile.id}`);

  const markRead = useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from("notifications").update({ is_read: true }).eq("id", id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const markAllRead = useMutation({
    mutationFn: async () =>
      unwrap(await supabase.from("notifications").update({ is_read: true }).eq("user_id", profile.id).eq("is_read", false)),
    onSuccess: () => {
      toast.success("Semua notifikasi ditandai sudah dibaca");
      qc.invalidateQueries({ queryKey: ["notifications"] });
    },
  });

  const remove = useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from("notifications").delete().eq("id", id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: ["notifications"] }),
  });

  const unreadCount = items.filter((n) => !n.is_read).length;

  return (
    <div>
      <PageHeader title="Notifikasi" description="Pemberitahuan antrean, booking, dan informasi klinik.">
        {unreadCount > 0 && (
          <Button variant="outline" onClick={() => markAllRead.mutate()} disabled={markAllRead.isPending}>
            <CheckCheck /> Tandai Semua Dibaca ({unreadCount})
          </Button>
        )}
        {canBroadcast && (
          <Button onClick={() => setOpenSend(true)}>
            <Send /> Kirim Pengumuman
          </Button>
        )}
      </PageHeader>

      <div className="space-y-3">
        {isLoading && <p className="text-sm text-muted-foreground">Memuat notifikasi...</p>}
        {!isLoading && items.length === 0 && (
          <Card>
            <CardContent className="flex flex-col items-center gap-2 py-12 text-center text-muted-foreground">
              <Bell className="size-8" />
              <p className="text-sm">Belum ada notifikasi.</p>
            </CardContent>
          </Card>
        )}
        {items.map((n) => (
          <Card key={n.id} className={cn("py-4", !n.is_read && "border-primary/40 bg-teal-50/40")}>
            <CardContent className="flex items-start justify-between gap-4">
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant={n.is_read ? "secondary" : "default"}>{n.type}</Badge>
                  <p className="font-semibold">{n.title}</p>
                  {!n.is_read && <span className="size-2 rounded-full bg-primary" />}
                </div>
                <p className="text-sm text-muted-foreground">{n.message}</p>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span>{formatDateTime(n.created_at)}</span>
                  {n.link && (
                    <Link
                      href={n.link}
                      onClick={() => !n.is_read && markRead.mutate(n.id)}
                      className="font-medium text-primary hover:underline"
                    >
                      Buka halaman →
                    </Link>
                  )}
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                {!n.is_read && (
                  <Button size="sm" variant="ghost" title="Tandai dibaca" onClick={() => markRead.mutate(n.id)}>
                    <CheckCheck />
                  </Button>
                )}
                <Button size="sm" variant="ghost" title="Hapus" onClick={() => remove.mutate(n.id)}>
                  <Trash2 className="text-muted-foreground" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {canBroadcast && <BroadcastDialog open={openSend} onOpenChange={setOpenSend} />}
    </div>
  );
}

function BroadcastDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
  const supabase = createClient();
  const qc = useQueryClient();
  const form = useForm<BroadcastInput>({
    resolver: zodResolver(broadcastSchema),
    defaultValues: { title: "", message: "", target: "all" },
  });
  const errors = form.formState.errors;

  const mutation = useMutation({
    mutationFn: async (v: BroadcastInput) => {
      const { data, error } = await supabase.functions.invoke("send-notification", { body: v });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data as { data: { sent: number } };
    },
    onSuccess: (res) => {
      toast.success(`Notifikasi terkirim ke ${res.data.sent} pengguna`);
      qc.invalidateQueries({ queryKey: ["notifications"] });
      form.reset();
      onOpenChange(false);
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Kirim Pengumuman</DialogTitle>
        </DialogHeader>
        <form onSubmit={form.handleSubmit((v) => mutation.mutate(v))} className="space-y-4">
          <Field label="Target penerima" error={errors.target?.message}>
            <Select {...form.register("target")}>
              <option value="all">Semua pengguna aktif</option>
              <option value="patient">Semua pasien</option>
              <option value="doctor">Semua dokter</option>
              <option value="receptionist">Semua resepsionis</option>
              <option value="admin">Semua admin</option>
            </Select>
          </Field>
          <Field label="Judul" error={errors.title?.message}>
            <Input placeholder="Contoh: Perubahan jam operasional" {...form.register("title")} />
          </Field>
          <Field label="Pesan" error={errors.message?.message}>
            <Textarea placeholder="Isi pengumuman..." {...form.register("message")} />
          </Field>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Batal
            </Button>
            <Button type="submit" disabled={mutation.isPending}>
              {mutation.isPending && <Loader2 className="animate-spin" />} Kirim
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
