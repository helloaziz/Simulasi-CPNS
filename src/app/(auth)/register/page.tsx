"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { createClient } from "@/lib/supabase/client";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [googleLoading, setGoogleLoading] = React.useState(false);
  const [needsConfirmation, setNeedsConfirmation] = React.useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (fullName.trim().length < 2) {
      toast.error("Nama lengkap minimal 2 karakter.");
      return;
    }
    if (password.length < 6) {
      toast.error("Password minimal 6 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      toast.error("Konfirmasi password tidak cocok.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: {
            full_name: fullName.trim(),
          },
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        toast.error(error.message);
        return;
      }

      if (data.session) {
        toast.success("Akun berhasil dibuat! Selamat belajar.");
        router.push("/dashboard");
        router.refresh();
      } else {
        setNeedsConfirmation(true);
        toast.success(
          "Pendaftaran berhasil! Silakan cek email untuk verifikasi akun."
        );
      }
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal mendaftar. Coba lagi."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleRegister() {
    setGoogleLoading(true);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (error) throw error;
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Daftar dengan Google belum dikonfigurasi di Supabase."
      );
      setGoogleLoading(false);
    }
  }

  return (
    <div className="apple-surface-alt min-h-screen flex flex-col text-[#1D1D1F]">
      <header className="apple-glass sticky top-0 z-30">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandLogo showTagline={false} />
          <Link
            href="/"
            className="rounded-full px-3.5 py-1.5 text-[13px] font-medium text-[#6E6E73] transition-colors hover:bg-black/[0.04] hover:text-[#1D1D1F]"
          >
            Kembali ke Beranda
          </Link>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-4 py-12">
        <div className="apple-card w-full max-w-[420px] rounded-3xl bg-white p-6 sm:p-8">
          <div className="space-y-2 text-center">
            <h1 className="apple-heading text-[26px] font-extrabold text-[#1D1D1F] sm:text-[28px]">
              Daftar Akun Gratis
            </h1>
            <p className="text-sm leading-relaxed text-[#6E6E73]">
              Mulai kerjakan paket soal gratis dan pantau hasil ujianmu.
            </p>
          </div>

          <div className="mt-6">
            {needsConfirmation ? (
              <div className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-5 text-center">
                <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
                <div className="space-y-1">
                  <h2 className="font-bold text-emerald-950">Cek Email Anda</h2>
                  <p className="text-sm leading-relaxed text-emerald-800">
                    Kami telah mengirimkan tautan konfirmasi ke{" "}
                    <span className="font-semibold">{email}</span>. Klik tautan
                    tersebut lalu masuk ke akun Anda.
                  </p>
                </div>
                <Link href="/login" className="block pt-1">
                  <Button className="h-11 w-full rounded-full bg-[#1D63EC] text-sm font-semibold text-white shadow-none hover:bg-[#1552CC]">
                    Ke Halaman Login
                  </Button>
                </Link>
              </div>
            ) : (
              <div className="space-y-5">
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div className="space-y-1.5">
                    <Label
                      htmlFor="fullName"
                      className="text-xs font-semibold text-[#1D1D1F]"
                    >
                      Nama Lengkap
                    </Label>
                    <Input
                      id="fullName"
                      type="text"
                      placeholder="Contoh: Budi Santoso"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="h-11 rounded-xl border-slate-200/90 bg-[#F5F5F7]/60 text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus-visible:border-[#1D63EC] focus-visible:bg-white"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="email"
                      className="text-xs font-semibold text-[#1D1D1F]"
                    >
                      Email
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      autoComplete="email"
                      placeholder="nama@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-11 rounded-xl border-slate-200/90 bg-[#F5F5F7]/60 text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus-visible:border-[#1D63EC] focus-visible:bg-white"
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="password"
                      className="text-xs font-semibold text-[#1D1D1F]"
                    >
                      Password
                    </Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? "text" : "password"}
                        autoComplete="new-password"
                        placeholder="Minimal 6 karakter"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="h-11 rounded-xl border-slate-200/90 bg-[#F5F5F7]/60 pr-10 text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus-visible:border-[#1D63EC] focus-visible:bg-white"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#6E6E73] transition-colors hover:text-[#1D1D1F] cursor-pointer"
                        aria-label="Tampilkan atau sembunyikan password"
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label
                      htmlFor="confirmPassword"
                      className="text-xs font-semibold text-[#1D1D1F]"
                    >
                      Konfirmasi Password
                    </Label>
                    <Input
                      id="confirmPassword"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      placeholder="Ulangi password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="h-11 rounded-xl border-slate-200/90 bg-[#F5F5F7]/60 text-sm text-[#1D1D1F] placeholder:text-[#86868B] focus-visible:border-[#1D63EC] focus-visible:bg-white"
                      required
                    />
                  </div>

                  <Button
                    type="submit"
                    className="h-11 w-full rounded-full bg-[#1D63EC] text-sm font-semibold text-white shadow-none hover:bg-[#1552CC]"
                    disabled={loading || googleLoading}
                  >
                    {loading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Mendaftarkan...
                      </>
                    ) : (
                      <>
                        Daftar Sekarang
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                </form>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-slate-200/80" />
                  </div>
                  <div className="relative flex justify-center text-[11px] font-medium uppercase tracking-wider">
                    <span className="bg-white px-3 text-[#86868B]">atau</span>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  className="h-11 w-full rounded-full border-slate-200/90 bg-white text-sm font-medium text-[#1D1D1F] shadow-none hover:bg-[#F5F5F7]"
                  disabled={loading || googleLoading}
                  onClick={handleGoogleRegister}
                >
                  {googleLoading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <svg
                      className="h-4 w-4"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
                    >
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.5 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.03v3.14C3.04 21.18 7.2 24 12 24z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.03 14.01c-.25-.74-.39-1.54-.39-2.36s.14-1.62.39-2.36V6.15H1.03C.37 7.47 0 8.95 0 10.5s.37 3.03 1.03 4.35l4-2.84z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.79 0 3.41.62 4.68 1.82l3.51-3.51C18.07 1.19 15.3 0 12 0 7.2 0 3.04 2.82 1.03 6.86l4 3.14c.98-2.94 3.73-5.25 6.97-5.25z"
                      />
                    </svg>
                  )}
                  Daftar dengan Google
                </Button>

                <p className="pt-1 text-center text-xs text-[#6E6E73]">
                  Sudah punya akun?{" "}
                  <Link
                    href="/login"
                    className="font-semibold text-[#1D63EC] hover:underline"
                  >
                    Masuk
                  </Link>
                </p>
              </div>
            )}
          </div>
        </div>

        <p className="mt-5 inline-flex items-center gap-1.5 text-xs text-[#6E6E73]">
          <ShieldCheck className="h-3.5 w-3.5 text-[#1D63EC]" />
          <span>Dilindungi autentikasi terenkripsi Supabase</span>
        </p>
      </main>
    </div>
  );
}
