import type { MissionProfile } from "@/lib/ble/missionSync";

/** Display robot-confirmed marks independently of its best-star totals. */
export default function MissionAchievements({ profile }: { profile: MissionProfile }) {
  return <>
    <p>Best stars total: {profile.missions.reduce((total, mission) => total + mission.bestStars, 0)}</p>
    <p>Unlocked adventures: {profile.unlockedAdventures.join(", ") || "None"}</p>
    {profile.missions.map(mission => <article key={mission.missionId}>
      <h3>{mission.missionId} · {mission.bestStars} best stars</h3>
      <ul>
        <li>Completion: {mission.objectives.completion ? "✓" : "Not earned"}</li>
        <li>Another approach: {mission.objectives.anotherApproach ? "✓" : "Not earned"}</li>
        <li>Bonus: {mission.objectives.bonus ? "✓" : "Not earned"}</li>
      </ul>
    </article>)}
    {!profile.missions.length && <p>No robot mission achievements yet.</p>}
  </>;
}
