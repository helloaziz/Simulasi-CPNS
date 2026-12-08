"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  CreditCard,
  Menu,
  Radio,
  Shield,
  User,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { ThemeToggleButton, useAppTheme } from "@/components/ThemeProvider";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { cn } from "@/lib/utils";
import type { Profile } from "@/types/database";

export function UserNavbar({ profile }: { profile: Profile }) {
  const pathname = usePathname();
  const { isDark, isExamActive } = useAppTheme();
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const navItems = [
    { href: "/dashboard", label: "Katalog Soal", icon: BookOpen },
    { href: "/dashboard/live", label: "Live Quiz", icon: Radio },
    { href: "/dashboard/payment", label: "Pembayaran", icon: CreditCard },
    { href: "/dashboard/profile", label: "Profil & Nilai", icon: User },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1380px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        {/* Left: Brand + Primary Navigation */}
        <div className="flex items-center gap-6 lg:gap-8 min-w-0">
          <div className="shrink-0 whitespace-nowrap">
            <BrandLogo href="/dashboard" showTagline={false} />
          </div>

          <nav className="hidden md:flex items-center gap-1.5">
            {navItems.map((item) => {
              const isActive =
                item.href === "/dashboard"
                  ? pathname === "/dashboard" ||
                    pathname.startsWith("/dashboard/exam")
                  : pathname.startsWith(item.href);

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "inline-flex items-center gap-2 whitespace-nowrap rounded-xl border px-3.5 py-2 text-sm font-medium transition-all duration-150",
                    isActive
                      ? isDark
                        ? "border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#7DD3FC] font-semibold"
                        : "border-blue-200 bg-blue-50 text-[#1D63EC] font-semibold"
                      : isDark
                      ? "border-transparent text-[#94A3B8] hover:border-[#3E5682] hover:bg-[#19243B] hover:text-[#F1F5F9]"
                      : "border-transparent text-slate-600 hover:border-slate-200 hover:bg-slate-100/80 hover:text-[#0A2558]"
                  )}
                >
                  <item.icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Right: Theme Switch, Admin Link, Profile & Logout */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          <ThemeToggleButton variant="compact" />

          {profile.role === "admin" && (
            <Link
              href="/admin/dashboard"
              className={cn(
                "inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all duration-150",
                isDark
                  ? "border-[#2C3E5E] bg-[#19243B] text-[#7DD3FC] hover:border-[#3E5682] hover:bg-[#202E4A]"
                  : "border-blue-200 bg-blue-50 text-[#1D63EC] hover:bg-blue-100"
              )}
            >
              <Shield className="h-3.5 w-3.5 shrink-0" />
              <span>Panel Admin</span>
            </Link>
          )}

          {!isExamActive && (
            <div className="h-6 w-px bg-slate-200" aria-hidden="true" />
          )}

          <div className="hidden xl:block text-right leading-tight max-w-[200px]">
            <p className="truncate text-xs font-bold text-[#0A2558]">
              {profile.full_name}
            </p>
            <p className="truncate text-[11px] text-slate-500">
              {profile.email}
            </p>
          </div>

          <div className="shrink-0 whitespace-nowrap">
            <LogoutButton />
          </div>
        </div>

        {/* Mobile Toggle */}
        <div className="flex items-center gap-2 md:hidden shrink-0">
          <ThemeToggleButton variant="compact" />
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="rounded-xl border border-slate-200 p-2 text-slate-700 transition-colors hover:bg-slate-50 cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Menu */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 space-y-2 md:hidden">
          {navItems.map((item) => {
            const isActive =
              item.href === "/dashboard"
                ? pathname === "/dashboard"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors",
                  isActive
                    ? isDark
                      ? "border-[#38BDF8]/40 bg-[#38BDF8]/15 text-[#7DD3FC] font-semibold"
                      : "border-blue-200 bg-blue-50 text-[#1D63EC] font-semibold"
                    : isDark
                    ? "border-transparent text-[#CBD5E1] hover:border-[#3E5682] hover:bg-[#19243B]"
                    : "border-transparent text-slate-700 hover:bg-slate-50"
                )}
              >
                <item.icon className="h-4 w-4" />
                <span>{item.label}</span>
              </Link>
            );
          })}

          {profile.role === "admin" && (
            <Link
              href="/admin/dashboard"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-2 rounded-xl bg-blue-50 px-3.5 py-2.5 text-sm font-semibold text-[#1D63EC]"
            >
              <Shield className="h-4 w-4" />
              <span>Buka Panel Admin</span>
            </Link>
          )}

          <div className="flex items-center justify-between border-t border-slate-100 pt-3">
            <div className="min-w-0 pr-3">
              <p className="truncate text-xs font-bold text-[#0A2558]">
                {profile.full_name}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {profile.email}
              </p>
            </div>
            <LogoutButton />
          </div>
        </div>
      )}
    </header>
  );
}
