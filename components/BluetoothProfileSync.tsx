"use client";

import { useEffect, useRef, useState } from "react";
import { BluetoothFixture, fixtureRobotId } from "@/lib/robot/mockSync/bluetoothFixture";
import { loadFixture, saveFixture } from "@/lib/robot/mockSync/cache";
import { pullFixture, type FixtureSnapshot } from "@/lib/robot/mockSync/snapshot";
import FixtureSnapshotView from "./FixtureSnapshotView";
import { Button, Card, SectionHeading } from "./ui/primitives";

export default function BluetoothProfileSync() {
  const client = useRef<BluetoothFixture | null>(null);
  const [snapshot, setSnapshot] = useState<FixtureSnapshot>();
  const [status, setStatus] = useState("Loading the browser’s saved snapshot…");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(true);
  const [connected, setConnected] = useState(false);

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
        client.current = fixture;
        await fixture.connect();
        setConnected(true);
        setStatus("Reading the Bluetooth fixture…");
      }
      if (!fixture) throw new Error("Connect to ELXIE Sync Fixture first.");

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

  return <Card className="elxie-stack">
    <SectionHeading title="Bluetooth profile sync" description="Read fictional profiles from the ELXIE Sync Fixture over Bluetooth." />
    {error ? <p role="alert">{error}{snapshot && " Showing the last complete snapshot."}</p>
      : <p role="status">{status}</p>}
    {snapshot && <FixtureSnapshotView snapshot={snapshot} />}
    {connected ? <>
      <Button disabled={busy} onClick={() => void sync("pull")}>Pull Bluetooth snapshot</Button>
      <Button variant="outline" disabled={busy} onClick={() => void sync("interrupt")}>Disconnect after first page</Button>
      <Button variant="outline" disabled={busy} onClick={() => { setError(""); client.current?.disconnect(); }}>Disconnect fixture</Button>
    </> : <Button disabled={busy} onClick={() => void sync("connect")}>Connect and sync fixture</Button>}
  </Card>;
}
