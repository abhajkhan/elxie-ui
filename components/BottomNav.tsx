"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Gamepad2, Home, Settings } from "lucide-react";
const tabs = [
  { label: "Home", href: "/", icon: Home },
  { label: "Playground", href: "/playground", icon: Gamepad2 },
  { label: "Settings", href: "/settings", icon: Settings },
] as const;
export default function BottomNav() {
  const pathname = usePathname();
  return <nav className="elxie-theme elxie-chrome elxie-bottomnav" aria-label="Main navigation">
    <div className="elxie-nav-inner">
      {tabs.map(({ label, href, icon: Icon }) => {
        const active = href === "/" ? pathname === "/" || pathname === "/rc-mode" : pathname === href || pathname.startsWith(href + "/");
        return <Link key={href} href={href} className="elxie-nav-link" data-active={active || undefined} aria-current={pathname === href ? "page" : active ? "location" : undefined}>
          <Icon size={22} aria-hidden="true" /><span>{label}</span>
        </Link>;
      })}
    </div>
  </nav>;
}
