"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, MailCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { registerSchema, type RegisterInput } from "@/lib/validations";

export default function RegisterPage() {
  const router = useRouter();
  const [sentTo, setSentTo] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema) });

  async function onSubmit(values: RegisterInput) {
    const supabase = createClient();
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/confirm`,
        data: {
          full_name: values.full_name,
          nik: values.nik,
          phone: values.phone,
          gender: values.gender,
          birth_date: values.birth_date,
        },
      },
    });
    if (error) {
      toast.error(
        error.message.includes("Database error") ? "NIK atau email sudah terdaftar" : error.message,
      );
      return;
    }
    if (data.session) {
      toast.success("Registrasi berhasil");
      router.replace("/dashboard");
      router.refresh();
    } else {
      setSentTo(values.email);
    }
  }

  if (sentTo) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <MailCheck className="size-12 text-primary" />
          <p className="text-lg font-semibold">Cek email Anda</p>
          <p className="text-sm text-muted-foreground">
            Kami mengirim link konfirmasi ke <b>{sentTo}</b>. Klik link tersebut untuk mengaktifkan akun.
          </p>
          <Button variant="outline" asChild>
            <Link href="/login">Ke halaman masuk</Link>
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Registrasi Pasien</CardTitle>
        <CardDescription>Nomor rekam medis akan dibuat otomatis setelah registrasi.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2">
          <Field label="Nama lengkap" error={errors.full_name?.message} className="sm:col-span-2">
            <Input {...register("full_name")} />
          </Field>
          <Field label="NIK" error={errors.nik?.message}>
            <Input inputMode="numeric" maxLength={16} {...register("nik")} />
          </Field>
          <Field label="No. HP" error={errors.phone?.message}>
            <Input inputMode="tel" placeholder="08xxxxxxxxxx" {...register("phone")} />
          </Field>
          <Field label="Jenis kelamin" error={errors.gender?.message}>
            <Select defaultValue="" {...register("gender")}>
              <option value="" disabled>
                Pilih...
              </option>
              <option value="male">Laki-laki</option>
              <option value="female">Perempuan</option>
            </Select>
          </Field>
          <Field label="Tanggal lahir" error={errors.birth_date?.message}>
            <Input type="date" {...register("birth_date")} />
          </Field>
          <Field label="Email" error={errors.email?.message} className="sm:col-span-2">
            <Input type="email" autoComplete="email" {...register("email")} />
          </Field>
          <Field label="Password" error={errors.password?.message}>
            <Input type="password" autoComplete="new-password" {...register("password")} />
          </Field>
          <Field label="Konfirmasi password" error={errors.confirm_password?.message}>
            <Input type="password" autoComplete="new-password" {...register("confirm_password")} />
          </Field>
          <Button type="submit" className="sm:col-span-2" disabled={isSubmitting}>
            {isSubmitting && <Loader2 className="animate-spin" />} Daftar
          </Button>
          <p className="text-center text-sm text-muted-foreground sm:col-span-2">
            Sudah punya akun?{" "}
            <Link href="/login" className="font-medium text-primary hover:underline">
              Masuk
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
