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
      setScrolled(window.scrollY > 8);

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
        if (rect.top <= 130) {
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
      <header
        className={cn(
          "apple-glass fixed top-0 inset-x-0 z-40 transition-colors duration-200",
          scrolled && "bg-white/85 border-slate-200/80"
        )}
      >
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <BrandLogo showTagline={false} />

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-7">
            {NAV_LINKS.map((item) => {
              const isActive = activeId === item.href;
              return (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleAnchorClick(e, item.href)}
                  className={cn(
                    "text-[13px] tracking-[-0.01em] transition-colors duration-150",
                    isActive
                      ? "font-semibold text-[#1D1D1F]"
                      : "font-normal text-[#6E6E73] hover:text-[#1D1D1F]"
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
                  className="h-8 rounded-full bg-[#1D63EC] px-4 text-xs font-medium text-white shadow-none hover:bg-[#1552CC]"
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
                    className="h-8 rounded-full px-3.5 text-xs font-normal text-[#1D1D1F] hover:bg-black/[0.04]"
                  >
                    Masuk
                  </Button>
                </Link>
                <Link href="/register">
                  <Button
                    size="sm"
                    className="h-8 rounded-full bg-[#1D63EC] px-4 text-xs font-medium text-white shadow-none hover:bg-[#1552CC]"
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
                    ? "h-8 rounded-full bg-[#1D63EC] px-3.5 text-xs text-white shadow-none hover:bg-[#1552CC]"
                    : "h-8 rounded-full border-slate-200 bg-white px-3.5 text-xs text-[#1D1D1F] shadow-none"
                }
              >
                {isLoggedIn ? "Dashboard" : "Masuk"}
              </Button>
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[#1D1D1F] transition-colors hover:bg-black/[0.04] cursor-pointer"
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

        {/* Mobile Frosted Glass Drawer */}
        {mobileOpen && (
          <div className="animate-menu-down border-t border-slate-200/70 bg-white/95 px-4 py-4 backdrop-blur-xl md:hidden">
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
                        ? "bg-black/[0.04] font-semibold text-[#1D1D1F]"
                        : "font-normal text-[#6E6E73] hover:bg-black/[0.04] hover:text-[#1D1D1F]"
                    )}
                  >
                    {item.label}
                  </a>
                );
              })}
            </nav>

            <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-200/70 pt-4">
              {isLoggedIn ? (
                <Link
                  href={dashboardHref}
                  onClick={() => setMobileOpen(false)}
                  className="col-span-2"
                >
                  <Button className="w-full rounded-full bg-[#1D63EC] text-white shadow-none hover:bg-[#1552CC]">
                    Buka Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                </Link>
              ) : (
                <>
                  <Link href="/login" onClick={() => setMobileOpen(false)}>
                    <Button
                      variant="outline"
                      className="w-full rounded-full border-slate-200 bg-white text-[#1D1D1F] shadow-none"
                    >
                      Masuk
                    </Button>
                  </Link>
                  <Link href="/register" onClick={() => setMobileOpen(false)}>
                    <Button className="w-full rounded-full bg-[#1D63EC] text-white shadow-none hover:bg-[#1552CC]">
                      Daftar Gratis
                    </Button>
                  </Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>
      <div aria-hidden="true" className="h-14 shrink-0" />
    </>
  );
}
