import type { ReactNode } from "react";
import { Sparkles } from "lucide-react";
import SubPageHeader from "@/components/SubPageHeader";
import { ButtonLink, Card, StatusPill } from "@/components/ui/primitives";

export function GamePage({ title, subtitle, backHref, children }: { title: string; subtitle?: string; backHref: string; children: ReactNode }) {
  return <main className="elxie-page"><SubPageHeader title={title} subtitle={subtitle} backHref={backHref} /><div className="elxie-content elxie-stack">{children}</div></main>;
}
export function GameUnavailable({ title, description, href = "/playground", upcoming = false }: { title: string; description: string; href?: string; upcoming?: boolean }) {
  return <Card className="elxie-stack"><Sparkles size={32} aria-hidden="true" />{upcoming && <StatusPill tone="info">Coming soon</StatusPill>}<h2 className="elxie-section-title">{title}</h2><p className="elxie-caption">{description}</p><ButtonLink fullWidth variant="outline" href={href}>Go back</ButtonLink></Card>;
}
