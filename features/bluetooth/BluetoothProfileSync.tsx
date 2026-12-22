"use client";

import { useEffect, useRef, useState } from "react";
import { BluetoothFixture, fixtureRobotId } from "@/lib/robot/mockSync/bluetoothFixture";
import { companionFixtureStorage, loadFixture, saveFixture } from "@/lib/robot/mockSync/cache";
import { pullFixture, type FixtureSnapshot } from "@/lib/robot/mockSync/snapshot";
import type { CompanionState } from "@/lib/ble/deviceState";
import type { MissionCache } from "@/lib/ble/missionSync";
import FixtureSnapshotView from "@/components/FixtureSnapshotView";
import { Button, Card, SectionHeading } from "@/components/ui/primitives";

export default function BluetoothProfileSync() {
  const client = useRef<BluetoothFixture | null>(null);
  const [snapshot, setSnapshot] = useState<FixtureSnapshot>();
  const [status, setStatus] = useState("Loading the browser’s saved snapshot…");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [connected, setConnected] = useState(false);
  const [companion, setCompanion] = useState<CompanionState | null>(null);
  const [missions, setMissions] = useState<MissionCache>();
  const [profileId, setProfileId] = useState("101");
  const [profileName, setProfileName] = useState("Maya");
  const [pendingLink, setPendingLink] = useState<{ linkId: string; cardId: string }>();
  const storage = useRef(companionFixtureStorage());

  useEffect(() => {
    let disposed = false;
    loadFixture(fixtureRobotId).then(saved => {
      if (disposed) return;
      setSnapshot(saved);
      setStatus(saved ? "Bluetooth fixture offline · Showing the saved snapshot." : "Ready to connect.");
    }).catch(() => {
      if (!disposed) setError("Couldn’t open the browser’s Bluetooth fixture cache.");
    }).finally(() => {
      if (!disposed) setBusy(false);
    });

    storage.current.load().then(saved => {
      if (!disposed) setMissions(saved);
    }).catch(() => { if (!disposed) setError("Couldn’t open the companion fixture cache."); });

    return () => {
      disposed = true;
      const fixture = client.current;
      client.current = null;
      fixture?.disconnect();
    };
  }, []);

  async function sync(action: "connect" | "pull" | "interrupt") {
    setBusy(true);
    setError("");
    setStatus(action === "connect" ? "Connecting to ELXIE Sync Fixture…" : "Reading the Bluetooth fixture…");
    try {
      let fixture = client.current;
      if (action === "connect") {
        if (!window.isSecureContext) throw new Error("Web Bluetooth needs HTTPS or localhost.");
        fixture = new BluetoothFixture(() => {
          if (client.current !== fixture) return;
          client.current = null;
          setConnected(false);
          setStatus("Bluetooth fixture offline.");
        });
        fixture.onCompanionState = state => {
          setCompanion(state);
          if (state) {
            storage.current = companionFixtureStorage(state.companion.generation);
            setMissions(saved => saved?.view.generation === state.companion.generation ? saved : undefined);
          }
        };
        fixture.onCompanionError = err => setError(err instanceof Error ? err.message : "Companion state unavailable.");
        client.current = fixture;
        await fixture.connect();
        setConnected(true);
        setStatus("Reading the Bluetooth fixture…");
      }
      if (!fixture) throw new Error("Connect to ELXIE Sync Fixture first.");

      if (fixture.supportsCompanion()) {
        if (action === "interrupt") throw new Error("Use disconnect to interrupt a companion transfer.");
        setMissions(await fixture.syncCompanion(storage.current));
        setStatus("Companion sync complete · All linked children saved locally. No cloud upload.");
        return;
      }
      await pullFixture(fixture, { save: async saved => {
        await saveFixture(saved);
        setSnapshot(saved);
      } }, index => {
        if (action === "interrupt" && index === 0) {
          fixture.disconnect();
          throw new Error("Bluetooth disconnected after the first page.");
        }
      });
      setStatus("Sync complete · Bluetooth snapshot saved and receipt confirmed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t sync the Bluetooth fixture.");
    } finally {
      setBusy(false);
    }
  }

  async function link(action: "begin" | "commit") {
    setBusy(true);
    setError("");
    try {
      const fixture = client.current;
      if (!fixture) throw new Error("Connect to the fixture first.");
      if (action === "begin") {
        setPendingLink(await fixture.beginProfileLink());
        setStatus("Virtual card read. Enter a fictional child ID and name, then save the link.");
      } else {
        if (!pendingLink) throw new Error("Read a virtual card first.");
        await fixture.linkProfile({ linkId: pendingLink.linkId, profileId, name: profileName }, pendingLink.cardId);
        setPendingLink(undefined);
        setMissions(await fixture.syncCompanion(storage.current));
        setStatus("Fictional child linked and companion progress saved locally.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn’t link the fixture profile.");
    } finally { setBusy(false); }
  }

  return <Card className="elxie-stack">
    <SectionHeading title="Bluetooth profile sync" description="Read fictional profiles from the ELXIE Sync Fixture over Bluetooth." />
    {error ? <p role="alert">{error}{snapshot && " Showing the last complete snapshot."}</p>
      : <p role="status">{status}</p>}
    {snapshot && !companion && <FixtureSnapshotView snapshot={snapshot} />}
    {companion && <p>Active fixture child: {companion.companion.activeProfileId ?? "None"}
      {" · "}Robot {companion.companion.robotId}{" · "}Generation {companion.companion.generation}</p>}
    {missions && <div>
      <p>Saved companion progress · revision {missions.view.throughRevision}</p>
      {missions.view.profiles.map(profile => <div key={profile.profileId}>
        <strong>Child {profile.profileId}</strong>
        <p>Unlocked adventures: {profile.unlockedAdventures.join(", ") || "None"}</p>
        {profile.missions.length === 0 && <p>No earned mission progress.</p>}
        {profile.missions.map(mission => <p key={mission.missionId}>
          Mission {mission.missionId}: {mission.bestStars} stars
          {mission.objectives.completion && " · Completion"}
          {mission.objectives.anotherApproach && " · Another approach"}
          {mission.objectives.bonus && " · Bonus"}
        </p>)}
      </div>)}
    </div>}
    {connected && companion && <div className="elxie-stack">
      <p>Link fictional children using an unallocated virtual card. Select cards through USB serial.</p>
      <label>Test child ID <input value={profileId} inputMode="numeric" maxLength={10}
        onChange={event => setProfileId(event.target.value)} disabled={busy} /></label>
      <label>Test child name <input value={profileName} maxLength={14}
        onChange={event => setProfileName(event.target.value)} disabled={busy} /></label>
      <Button disabled={busy} onClick={() => void link("begin")}>Read virtual card</Button>
      {pendingLink && <>
        <p>Pending card: {pendingLink.cardId}</p>
        <Button disabled={busy || !profileId || !profileName} onClick={() => void link("commit")}>Save fictional child link</Button>
      </>}
    </div>}
    {connected ? <>
      <Button disabled={busy} onClick={() => void sync("pull")}>Pull Bluetooth snapshot</Button>
      {!companion && <Button variant="outline" disabled={busy} onClick={() => void sync("interrupt")}>Disconnect after first page</Button>}
      <Button variant="outline" disabled={busy} onClick={() => { setError(""); client.current?.disconnect(); }}>Disconnect fixture</Button>
    </> : <Button disabled={busy} onClick={() => void sync("connect")}>Connect and sync fixture</Button>}
  </Card>;
}
