"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CreditCard,
  ExternalLink,
  KeyRound,
  LayoutDashboard,
  Menu,
  Radio,
  Settings,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggleButton } from "@/components/ThemeProvider";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";

interface AdminSidebarProps {
  profile: Profile;
  pendingPaymentsCount: number;
}

export function AdminSidebar({
  profile,
  pendingPaymentsCount,
}: AdminSidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const navItems = [
    {
      href: "/admin/dashboard",
      label: "Ringkasan",
      icon: LayoutDashboard,
    },
    {
      href: "/admin/packages",
      label: "Paket & Soal",
      icon: BookOpen,
    },
    {
      href: "/admin/live",
      label: "Live Quiz",
      icon: Radio,
    },
    {
      href: "/admin/payments",
      label: "Verifikasi Bayar",
      icon: CreditCard,
      badge: pendingPaymentsCount > 0 ? pendingPaymentsCount : undefined,
    },
    {
      href: "/admin/access",
      label: "Kontrol Akses",
      icon: KeyRound,
    },
    {
      href: "/admin/settings",
      label: "Pengaturan Bayar",
      icon: Settings,
    },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white border-r border-slate-200 p-4">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-1">
          <BrandLogo href="/admin/dashboard" showTagline={false} />
          <Badge className="rounded-full border-transparent bg-[#1D63EC] px-2.5 text-[10px] text-white hover:bg-[#1D63EC]">
            Admin
          </Badge>
        </div>

        <nav className="space-y-1">
          {navItems.map((item) => {
            const isActive =
              pathname === item.href ||
              (item.href !== "/admin/dashboard" &&
                pathname.startsWith(item.href));

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center justify-between rounded-xl px-3.5 py-2.5 text-[13px] tracking-[-0.01em] transition-all duration-200 ease-[cubic-bezier(0.25,0.1,0.25,1)] active:scale-[0.98]",
                  isActive
                    ? "bg-blue-50 text-[#1D63EC] font-semibold"
                    : "font-medium text-slate-600 hover:bg-slate-50 hover:text-[#0A2558]"
                )}
              >
                <span className="flex items-center gap-2.5">
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && (
                  <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2.5 border-t border-slate-200 pt-4">
        <div className="px-2">
          <p className="truncate text-sm font-semibold text-[#0A2558]">
            {profile.full_name}
          </p>
          <p className="truncate text-xs text-slate-500">{profile.email}</p>
        </div>

        <ThemeToggleButton variant="sidebar" />

        <Link
          href="/dashboard"
          className="flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 transition-all duration-200 ease-[cubic-bezier(0.25,0.1,0.25,1)] hover:bg-slate-50 active:scale-[0.98]"
        >
          <span>Tampilan User</span>
          <ExternalLink className="h-3.5 w-3.5" />
        </Link>

        <LogoutButton className="w-full justify-center rounded-xl" />
      </div>
    </div>
  );

  return (
    <>
      {/* Mobile Top Bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/85 px-4 backdrop-blur-xl lg:hidden">
        <BrandLogo href="/admin/dashboard" showTagline={false} />
        <div className="flex items-center gap-2">
          <ThemeToggleButton variant="compact" />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-slate-200 text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
            aria-label="Toggle menu admin"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="animate-dialog-backdrop fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-64 max-w-[80vw] h-full">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col">
        {sidebarContent}
      </aside>
    </>
  );
}
