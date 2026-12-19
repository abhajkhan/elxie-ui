import type { FixtureSnapshot } from "@/lib/robot/mockSync/snapshot";

export default function FixtureSnapshotView({ snapshot }: { snapshot: FixtureSnapshot }) {
  return <>
    <p className="elxie-caption">Generation {snapshot.generation} · Revision {snapshot.revision}</p>
    <ul className="elxie-stack">
      {snapshot.profiles.map(profile => <li key={profile.id}>
        <strong>{profile.name}</strong>{profile.id === snapshot.activeProfileId && " · Active on fixture"}
        <p>Zoom Zoom · {profile.stars} {profile.stars === 1 ? "star" : "stars"} · Pet score {profile.petScore}%</p>
      </li>)}
    </ul>
  </>;
}
