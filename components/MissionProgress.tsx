"use client";

import { useBleConnection } from "@/context/BleContext";
import { Button } from "./ui/primitives";
import MissionAchievements from "./MissionAchievements";

export default function MissionProgress({ robotId, profileId }: { robotId?: string; profileId?: string }) {
  const { missionView, missionStatus, retryMissionSync } = useBleConnection();
  const profile = missionView?.robotId === robotId ? missionView?.profiles.find(p => p.profileId === profileId) : undefined;
  return <section className="elxie-stack" aria-label="Robot mission progress">
    <h2 className="elxie-section-title">Mission progress</h2>
    <p role="status">{missionStatus}</p>
    {profile ? <MissionAchievements profile={profile} /> : <p>No saved robot progress for this child.</p>}
    <Button variant="outline" onClick={retryMissionSync}>Retry progress sync</Button>
  </section>;
}
