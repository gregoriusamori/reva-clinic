"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/components/session-provider";
import { PageHeader } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { ROLE_LABELS } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { getErrorMessage, unwrap } from "@/lib/utils";
import { passwordSchema, profileSchema, type PasswordInput, type ProfileInput } from "@/lib/validations";

export default function ProfilePage() {
  const router = useRouter();
  const supabase = createClient();
  const { profile } = useSession();
  const [uploading, setUploading] = useState(false);

  const profileForm = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: { full_name: profile.full_name, phone: profile.phone ?? "" },
  });

  const passwordForm = useForm<PasswordInput>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { password: "", confirm_password: "" },
  });

  const updateProfile = useMutation({
    mutationFn: async (v: ProfileInput) =>
      unwrap(await supabase.from("profiles").update({ full_name: v.full_name, phone: v.phone || null }).eq("id", profile.id)),
    onSuccess: () => {
      toast.success("Profil diperbarui");
      router.refresh();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  const updatePassword = useMutation({
    mutationFn: async (v: PasswordInput) => {
      const { error } = await supabase.auth.updateUser({ password: v.password });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Password berhasil diubah");
      passwordForm.reset();
    },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  async function uploadAvatar(file?: File) {
    if (!file) return;
    setUploading(true);
    try {
      const ext = file.name.split(".").pop() || "jpg";
      const path = `${profile.id}/avatar-${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from("avatars").upload(path, file, { upsert: true });
      if (upErr) throw upErr;
      const { data } = supabase.storage.from("avatars").getPublicUrl(path);
      const { error } = await supabase.from("profiles").update({ avatar_url: data.publicUrl }).eq("id", profile.id);
      if (error) throw error;
      toast.success("Foto profil diperbarui");
      router.refresh();
    } catch (e) {
      toast.error(getErrorMessage(e));
    } finally {
      setUploading(false);
    }
  }

  return (
    <div>
      <PageHeader title="Profil Saya" description="Kelola informasi akun dan keamanan password." />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Informasi Akun</CardTitle>
            <CardDescription>{profile.email}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center gap-4">
              {profile.avatar_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.avatar_url} alt="" className="size-16 rounded-full object-cover" />
              ) : (
                <span className="flex size-16 items-center justify-center rounded-full bg-primary text-2xl font-bold text-white">
                  {profile.full_name.charAt(0).toUpperCase() || "U"}
                </span>
              )}
              <div className="space-y-1.5">
                <Badge>{ROLE_LABELS[profile.role]}</Badge>
                <div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-3 py-1 text-xs font-medium hover:bg-accent">
                    <Camera className="size-3.5" /> {uploading ? "Mengunggah..." : "Ganti Foto"}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploading}
                      onChange={(e) => uploadAvatar(e.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>
            </div>

            <form onSubmit={profileForm.handleSubmit((v) => updateProfile.mutate(v))} className="space-y-4">
              <Field label="Nama lengkap" error={profileForm.formState.errors.full_name?.message}>
                <Input {...profileForm.register("full_name")} />
              </Field>
              <Field label="No. HP" error={profileForm.formState.errors.phone?.message}>
                <Input placeholder="08xxxxxxxxxx" {...profileForm.register("phone")} />
              </Field>
              <Button type="submit" disabled={updateProfile.isPending}>
                {updateProfile.isPending && <Loader2 className="animate-spin" />} Simpan Perubahan
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ubah Password</CardTitle>
            <CardDescription>Gunakan minimal 8 karakter yang kuat.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={passwordForm.handleSubmit((v) => updatePassword.mutate(v))} className="space-y-4">
              <Field label="Password baru" error={passwordForm.formState.errors.password?.message}>
                <Input type="password" autoComplete="new-password" {...passwordForm.register("password")} />
              </Field>
              <Field label="Konfirmasi password baru" error={passwordForm.formState.errors.confirm_password?.message}>
                <Input type="password" autoComplete="new-password" {...passwordForm.register("confirm_password")} />
              </Field>
              <Button type="submit" disabled={updatePassword.isPending}>
                {updatePassword.isPending && <Loader2 className="animate-spin" />} Ubah Password
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
