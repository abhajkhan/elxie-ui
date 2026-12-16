"use client";

import { Animal } from "./ProfileCards";
import styles from "./FamilySetup.module.css";
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import { Bluetooth, Plus, RotateCcw, Users } from "lucide-react";
import { useBleConnection } from "@/context/BleContext";
import { cards, type Family } from "@/lib/family";
import { activeChild, cardIds, syncProfiles, type ProfileList } from "@/lib/robot/RobotLink";
import { SimRobot } from "@/lib/robot/sim/SimRobot";
import { SimRobotLink } from "@/lib/robot/sim/SimRobotLink";
import { Button, Card } from "./ui/primitives";

type Props = {
  parentId: string;
  family: Family;
  snapshot: ProfileList | null;
  setSnapshot: Dispatch<SetStateAction<ProfileList | null>>;
  simulate: boolean;
  onMode: (enabled: boolean) => void;
  onConnect: () => void;
  onAdd: () => void;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onSwitch: () => void;
};

export default function ProfileHome({ parentId, family, snapshot, setSnapshot, simulate, onMode, onConnect, onAdd, selectedId, onSelect, onSwitch }: Props) {
  const ble = useBleConnection();
  const paired = !!family.robotId && ble.deviceInfo?.deviceId === family.robotId;
  const live = paired ? ble.profileLink : null;
  const [sim, setSim] = useState<SimRobotLink | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const key = "elxie_last_card:" + parentId + ":" + family.robotId;

  useEffect(() => {
    let disposed = false;
    let running = false;
    let queued = false;
    let unsubscribe: (() => void) | undefined;

    function cachedProfile(): ProfileList {
      let cached = null;
      try {
        if (!simulate && family.robotId) cached = localStorage.getItem(key);
      } catch { /* Browser storage is optional for live profiles. */ }
      return { profiles: [], activeCardId: cached, activeCardSource: cached ? "restored" : "default" };
    }

    function failed(message: string) {
      if (disposed) return;
      const fallback = cachedProfile();
      setSnapshot(previous => previous ?? fallback);
      setError(message);
    }

    async function start() {
      if (disposed) return;
      const simulator = simulate ? new SimRobotLink(new SimRobot(localStorage, parentId)) : null;
      const link = simulator ?? live;
      setSim(simulator);
      if (!link) {
        setSnapshot(cachedProfile());
        return;
      }

      async function refresh() {
        if (!link || disposed) return;
        if (running) { queued = true; return; }
        running = true;
        try {
          const state = await syncProfiles(link, family.children);
          if (disposed) return;
          setSnapshot(state);
          setError("");
          if (!simulate) {
            try {
              if (state.activeCardId) localStorage.setItem(key, state.activeCardId);
              else localStorage.removeItem(key);
            } catch { /* Live state still works */ }
          }
        } catch {
          failed("Couldn’t sync the profile cards. Your profiles are saved.");
        } finally {
          running = false;
          if (queued) { queued = false; void refresh(); }
        }
      }

      unsubscribe = link.onProfileChange(refresh);
      await refresh();
    }

    void Promise.resolve().then(start).catch(() => {
      failed("The simulator needs browser storage.");
    });
    return () => { disposed = true; unsubscribe?.(); };
  }, [attempt, family, key, live, parentId, setSnapshot, simulate]);

  const robotChild = activeChild(family.children, snapshot?.activeCardId ?? null);
  const child = family.children.find(item => item.childId === selectedId) ?? robotChild;
  const registered = snapshot?.profiles.some(p => p.cardId === cardIds[child.card]);
  const source = snapshot?.activeCardSource;
  function run(action: () => void) {
    try { action(); } catch { setError("Couldn’t update the simulated robot. Check browser storage."); }
  }

  return <section className="elxie-stack" aria-label="Child profile">
    {snapshot && <>
      <div className={styles.explorer} aria-live="polite">
        <Animal card={child.card} />
        <div className="min-w-0">
          <span className="elxie-caption">Explorer · {cards[child.card]}</span>
          <h1 className="elxie-section-title">{child.name}</h1>
        </div>
        <Button variant="outline" icon={<Users />} onClick={onSwitch}>Switch profiles</Button>
      </div>
      {registered && snapshot.activeCardId && snapshot.activeCardId !== cardIds[child.card] &&
        <Card tone="amber" role="status">{simulate ? "The simulator" : "ELXIE"} has the {cards[robotChild.card]} card. Insert the {cards[child.card]} card to play as {child.name}.</Card>}
      {family.children.length === 1 && <Button variant="outline" icon={<Plus />} onClick={onAdd}>Add a second child</Button>}
    </>}
    {!snapshot && !error && <p role="status">Opening profile…</p>}
    {error && <div role="alert" className="elxie-stack"><p>{error}</p>
      <Button variant="outline" onClick={() => { setError(""); setAttempt(attempt + 1); }}>Retry card sync</Button>
    </div>}
    {simulate ? <Card tone="amber" className="elxie-stack">
      <h2 className="elxie-section-title">Profile simulator</h2>
      {sim && snapshot && <>
        <p role="status">{source === "restored" ? "Last card restored" : source === "inserted" ? "Card inserted" : "Default card"} · {cards[robotChild.card]}</p>
        <div className="elxie-grid">
          {family.children.map(item => <Button key={item.childId} variant="outline"
            disabled={!snapshot.profiles.some(p => p.cardId === cardIds[item.card])}
            onClick={() => run(() => { sim.insert(cardIds[item.card]); onSelect(null); })}>Insert {cards[item.card]}</Button>)}
        </div>
        <Button variant="outline" icon={<RotateCcw />} onClick={() => run(() => sim.restart())}>Restart simulator</Button>
      </>}
      <Button variant="ghost" onClick={() => onMode(false)}>Exit simulator</Button>
    </Card> : <div className="elxie-grid">
      <Button variant="outline" icon={<Bluetooth />} onClick={onConnect}>{paired ? "Manage ELXIE" : "Link ELXIE"}</Button>
      <Button variant="outline" onClick={() => onMode(true)}>Simulate cards</Button>
    </div>}
  </section>;
}
