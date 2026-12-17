"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Blocks, BookOpen, Home, Map } from "lucide-react";
const tabs = [
  { label: "Home", href: "/", icon: Home },
  { label: "Adventure", href: "/adventure", icon: Map },
  { label: "Programs", href: "/programs", icon: Blocks },
  { label: "Journal", href: "/journal", icon: BookOpen },
] as const;
export default function BottomNav() {
  const pathname = usePathname();
  return <nav className="elxie-theme elxie-chrome elxie-bottomnav" aria-label="Main navigation">
    <div className="elxie-nav-inner">
      {tabs.map(({ label, href, icon: Icon }) => {
        const active = pathname === href || (href === "/" && pathname === "/rc-mode") ||
          (href === "/adventure" && (pathname === "/playground" || pathname.startsWith("/playground/")));
        return <Link key={href} href={href} className="elxie-nav-link" data-active={active || undefined} aria-current={pathname === href ? "page" : active ? "location" : undefined}>
          <Icon size={22} aria-hidden="true" /><span>{label}</span>
        </Link>;
      })}
    </div>
  </nav>;
}
