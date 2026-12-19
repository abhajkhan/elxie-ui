"use client";

import { useEffect, useState } from "react";
import { loadFixture, saveFixture } from "@/lib/robot/mockSync/cache";
import { pullFixture, type FixtureSnapshot } from "@/lib/robot/mockSync/snapshot";
import { mockSource, updateMockRobot } from "@/lib/robot/mockSync/source";
import { Button, Card, SectionHeading } from "./ui/primitives";

export default function MockProfileSync() {
  const [snapshot, setSnapshot] = useState<FixtureSnapshot>();
  const [status, setStatus] = useState("Loading the browser’s saved snapshot…");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    let disposed = false;
    loadFixture().then(saved => {
      if (disposed) return;
      setSnapshot(saved);
      setStatus(saved ? "Saved snapshot · Sync to check the mock robot." : "Ready to sync.");
    }).catch(() => {
      if (!disposed) setError("Couldn’t open the browser’s mock sync cache.");
    }).finally(() => {
      if (!disposed) setBusy(false);
    });
    return () => { disposed = true; };
  }, []);

  async function sync(action: "pull" | "interrupt" | "update") {
    setBusy(true);
    setError("");
    setStatus("Syncing fictional profiles…");
    try {
      if (action === "update") updateMockRobot(localStorage);
      const saved = await pullFixture(mockSource(localStorage, action === "interrupt"), { save: saveFixture });
      setSnapshot(saved);
      setStatus("Sync complete · Snapshot saved and receipt confirmed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t sync the mock robot.");
    } finally {
      setBusy(false);
    }
  }

  return <Card className="elxie-stack">
    <SectionHeading title="Mock profile sync" description="Development fixture. Fictional profiles are stored only in this browser." />
    {error ? <p role="alert">{error}{snapshot && " Showing the last complete snapshot."}</p>
      : <p role="status">{status}</p>}
    {snapshot && <>
      <p className="elxie-caption">Generation {snapshot.generation} · Revision {snapshot.revision}</p>
      <ul className="elxie-stack">
        {snapshot.profiles.map(profile => <li key={profile.id}>
          <strong>{profile.name}</strong>{profile.id === snapshot.activeProfileId && " · Active on mock robot"}
          <p>Zoom Zoom · {profile.stars} {profile.stars === 1 ? "star" : "stars"} · Pet score {profile.petScore}%</p>
        </li>)}
      </ul>
    </>}
    <Button disabled={busy} onClick={() => void sync("pull")}>Sync mock robot</Button>
    <Button variant="outline" disabled={busy} onClick={() => void sync("interrupt")}>Simulate interrupted sync</Button>
    <Button variant="outline" disabled={busy || !snapshot} onClick={() => void sync("update")}>Update Maya’s robot result and sync</Button>
  </Card>;
}
