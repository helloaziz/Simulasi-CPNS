"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface LandingNavbarProps {
  isLoggedIn: boolean;
  dashboardHref: string;
}

const NAV_LINKS = [
  { href: "#keunggulan", label: "Keunggulan" },
  { href: "#simulasi", label: "Simulasi CAT" },
  { href: "#ambang-batas", label: "Ambang Batas" },
  { href: "#paket-soal", label: "Paket Soal" },
  { href: "#faq", label: "FAQ" },
];

export function LandingNavbar({
  isLoggedIn,
  dashboardHref,
}: LandingNavbarProps) {
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [activeId, setActiveId] = React.useState<string>("");
  const [scrolled, setScrolled] = React.useState(false);

  React.useEffect(() => {
    let rafId = 0;

    const updateOnScroll = () => {
      rafId = 0;
      setScrolled(window.scrollY > 12);

      const nearBottom =
        window.innerHeight + window.scrollY >=
        document.documentElement.scrollHeight - 40;
      if (nearBottom) {
        setActiveId(NAV_LINKS[NAV_LINKS.length - 1].href);
        return;
      }

      let current = "";
      for (const link of NAV_LINKS) {
        const el = document.getElementById(link.href.slice(1));
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        if (rect.top <= 140) {
          current = link.href;
        }
      }
      setActiveId(current);
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateOnScroll);
      }
    };

    updateOnScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  function handleAnchorClick(
    e: React.MouseEvent<HTMLAnchorElement>,
    href: string
  ) {
    const targetId = href.slice(1);
    const el = document.getElementById(targetId);
    if (el) {
      e.preventDefault();
      setActiveId(href);
      setMobileOpen(false);
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      window.history.replaceState(null, "", href);
    }
  }

  return (
    <>
      <header className="fixed top-0 inset-x-0 z-40 px-3 pt-2.5 sm:px-6 sm:pt-3.5">
        <div
          className={cn(
            "liquid-glass-nav mx-auto flex h-13 max-w-6xl items-center justify-between rounded-full px-4 sm:px-5 transition-all duration-300 ease-[cubic-bezier(0.25,0.1,0.25,1)]",
            scrolled && "shadow-[0_12px_34px_rgba(15,23,42,0.09)]"
          )}
        >
          <BrandLogo showTagline={false} />

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-6">
            {NAV_LINKS.map((item) => {
              const isActive = activeId === item.href;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleAnchorClick(e, item.href)}
                  className={cn(
                    "text-[13px] tracking-[-0.01em] transition-colors duration-200",
                    isActive
                      ? "font-semibold text-[#1D1D1F]"
                      : "font-medium text-[#6E6E73] hover:text-[#1D1D1F]"
                  )}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {/* Desktop Actions */}
          <div className="hidden md:flex items-center gap-2">
            {isLoggedIn ? (
              <Link href={dashboardHref}>
                <Button
                  size="sm"
                  className="liquid-glass-blue h-8 rounded-full px-4 text-xs font-semibold"
                >
                  Buka Dashboard
                  <ArrowRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
            ) : (
              <>
                <Link href="/login">
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-8 rounded-full px-3.5 text-xs font-medium text-[#1D1D1F] hover:bg-slate-900/5"
                  >
                    Masuk
                  </Button>
                </Link>
                <Link href="/register">
                  <Button
                    size="sm"
                    className="h-8 rounded-full px-4 text-xs font-semibold shadow-none"
                  >
                    Daftar Gratis
                  </Button>
                </Link>
              </>
            )}
          </div>

          {/* Mobile Right Actions + Hamburger */}
          <div className="flex items-center gap-2 md:hidden">
            <Link href={isLoggedIn ? dashboardHref : "/login"}>
              <Button
                size="sm"
                variant={isLoggedIn ? "default" : "outline"}
                className={
                  isLoggedIn
                    ? "h-8 rounded-full px-3.5 text-xs shadow-none"
                    : "h-8 rounded-full border-slate-200/80 bg-white/80 px-3.5 text-xs text-[#1D1D1F] shadow-none"
                }
              >
                {isLoggedIn ? "Dashboard" : "Masuk"}
              </Button>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#1D1D1F] transition-colors hover:bg-slate-900/5 cursor-pointer"
              aria-label="Buka menu navigasi"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Floating Liquid Glass Drawer */}
        {mobileOpen && (
          <div className="liquid-glass animate-menu-down mx-auto mt-2 max-w-6xl rounded-3xl p-4 md:hidden">
            <nav className="space-y-1">
              {NAV_LINKS.map((item) => {
                const isActive = activeId === item.href;
                return (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={(e) => handleAnchorClick(e, item.href)}
                    className={cn(
                      "block rounded-xl px-3.5 py-2.5 text-sm transition-colors",
                      isActive
                        ? "bg-slate-900/5 font-semibold text-[#1D1D1F]"
                        : "font-medium text-[#6E6E73] hover:bg-slate-900/5 hover:text-[#1D1D1F]"
                    )}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>

            <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-200/60 pt-4">
              {isLoggedIn ? (
                <Link
                  href={dashboardHref}
                  onClick={() => setMobileOpen(false)}
                  className="col-span-2"
                >
                  <Button className="w-full rounded-full shadow-none">
                    Buka Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              ) : (
                <>
                  <Link href="/login" onClick={() => setMobileOpen(false)}>
                    <Button
                      variant="outline"
                      className="w-full rounded-full border-slate-200/80 bg-white/80 text-[#1D1D1F] shadow-none"
                    >
                      Masuk
                    </Button>
                  </Link>
                  <Link href="/register" onClick={() => setMobileOpen(false)}>
                    <Button className="w-full rounded-full shadow-none">
                      Daftar Gratis
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>
      <div aria-hidden="true" className="h-18 shrink-0" />
    </>
  );
}
