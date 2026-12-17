"use client";

import { useContext } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ExplorerContext } from "@/components/FamilySetup";
import { Animal } from "@/components/ProfileCards";
import { Stamp } from "@/components/adventure/Preview";
import { Card } from "@/components/ui/primitives";
import { chapters, missionCount } from "@/data/adventures";

export default function JournalPage() {
  const child = useContext(ExplorerContext);
  return <main className="elxie-page"><div className="elxie-content elxie-stack">
    <h1 className="elxie-title">My Explorer Journal</h1>
    <Card tone="amber" className="elxie-stack">
      <div className="flex items-center gap-3">
        {child && <div className="w-20 shrink-0"><Animal card={child.card} /></div>}
        <div className="min-w-0">
          <h2 className="elxie-section-title">{child ? `${child.name}’s journal` : "Mission collection"}</h2>
          <p>0 of {missionCount} missions · 0 stars</p>
        </div>
      </div>
      <p>Tap a game to preview its three star challenges. Scoring is coming soon.</p>
    </Card>
    {chapters.map(chapter => <Card key={chapter.number} className="elxie-stack" data-chapter={chapter.number}>
      <Link className="elxie-modal-heading" href={`/playground/${chapter.number}`}>
        <h2 className="elxie-section-title">{chapter.title}</h2>
        <ChevronRight aria-hidden="true" />
      </Link>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,6.25rem),1fr))] gap-2">
        {chapter.missions.map(mission => <Stamp key={mission.id} mission={mission} />)}
      </div>
      <p className="elxie-caption">{chapter.theme} · 0 of {chapter.missions.length} stamps</p>
    </Card>)}
  </div></main>;
}
