"use client";

import RobotCard from "./home/RobotCard";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Gamepad2, BookOpen, Map, Blocks } from "lucide-react";
import { useBleConnection } from "@/context/BleContext";
import { DeveloperHomeReady } from "./DeveloperSlots";
import { ButtonLink, SectionHeading } from "@/components/ui/primitives";
import { chapters, missionCount } from "@/data/adventures";
import { ChapterCard } from "./adventure/Preview";

export default function HomeDashboard() {
  const { status, openModal } = useBleConnection();
  const router = useRouter();
  const connected = status === "connected";
  const drive = () => { if (connected) router.push("/rc-mode"); else openModal(); };
  return <section className="elxie-stack" aria-label="Home dashboard">
    {process.env.NODE_ENV === "development" && <DeveloperHomeReady />}
    <RobotCard />
    <div className="elxie-stack">
      <SectionHeading title="Your adventure" description={`${chapters.length} chapters · ${missionCount} missions to explore`} />
      <ChapterCard chapter={chapters[0]} />
      <ButtonLink variant="outline" href="/playground">Browse all chapters</ButtonLink>
    </div>
    <div className="elxie-stack">
      <SectionHeading title="Choose your play" />
      <div className="elxie-activity-grid">
        <button type="button" className="elxie-activity" data-tone="blue" onClick={drive}><Gamepad2 size={28} aria-hidden="true" /><strong>Free ride</strong><span>Drive your robot</span></button>
        <Link className="elxie-activity" data-tone="amber" href="/adventure"><Map size={28} aria-hidden="true" /><strong>Adventure</strong><span>Explore the map</span></Link>
        <Link className="elxie-activity" data-tone="coral" href="/programs"><Blocks size={28} aria-hidden="true" /><strong>Programs</strong><span>Build with blocks</span></Link>
        <Link className="elxie-activity" data-tone="teal" href="/journal"><BookOpen size={28} aria-hidden="true" /><strong>Journal</strong><span>See your discoveries</span></Link>
      </div>
    </div>
  </section>;
}
