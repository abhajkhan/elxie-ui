"use client";

import HomeAdventure from "./home/HomeAdventure";
import RobotCard from "./home/RobotCard";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useBleConnection } from "@/context/BleContext";
import { DeveloperHomeReady } from "./DeveloperSlots";
import { SectionHeading } from "@/components/ui/primitives";
import art from "./home/PlayTiles.module.css";

export default function HomeDashboard() {
  const { status, openModal } = useBleConnection();
  const router = useRouter();
  const connected = status === "connected";
  const drive = () => { if (connected) router.push("/rc-mode"); else openModal(); };
  return <section className="elxie-stack" aria-label="Home dashboard">
    {process.env.NODE_ENV === "development" && <DeveloperHomeReady />}
    <RobotCard />
    <HomeAdventure />
    <div className="elxie-stack">
      <SectionHeading title="Choose your play" />
      <div className={art.grid}>
        <button type="button" className={`${art.tile} ${art.ride}`} onClick={drive}><span className={art.sticker} aria-hidden="true" /><strong>Free ride</strong><span>Drive your robot</span></button>
        <Link className={`${art.tile} ${art.adventure}`} href="/adventure"><span className={art.sticker} aria-hidden="true" /><strong>Adventure</strong><span>Explore the map</span></Link>
        <Link className={`${art.tile} ${art.programs}`} href="/programs"><span className={art.sticker} aria-hidden="true" /><strong>Programs</strong><span>Build with blocks</span></Link>
        <Link className={`${art.tile} ${art.journal}`} href="/journal"><span className={art.sticker} aria-hidden="true" /><strong>Journal</strong><span>See your discoveries</span></Link>
      </div>
    </div>
  </section>;
}
