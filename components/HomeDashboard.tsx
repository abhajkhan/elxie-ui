"use client";

import HomeAdventure from "./home/HomeAdventure";
import PlayCards from "./home/PlayCards";
import { DeveloperHomeReady } from "./DeveloperSlots";

export default function HomeDashboard() {
  return <section className="elxie-stack" aria-label="Home dashboard">
    {process.env.NODE_ENV === "development" && <DeveloperHomeReady />}
    <HomeAdventure />
    <PlayCards />
  </section>;
}
