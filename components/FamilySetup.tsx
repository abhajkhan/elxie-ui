"use client";

import { createContext, useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import { SettingsLock } from "./SettingsAccess";
import { ArrowLeft, Bluetooth } from "lucide-react";
import { useBleConnection } from "@/context/BleContext";
import { CardChoice, PlayerCards } from "./ProfileCards";
import { type Card, type Child, type Family } from "@/lib/family";
import { Button, IconButton } from "./ui/primitives";
import ProfileHome from "./ProfileHome";
import { activeChild, type ProfileList } from "@/lib/robot/RobotLink";
import auth from "./ui/AuthScreen.module.css";
import styles from "./FamilySetup.module.css";

export const ExplorerContext = createContext<Child | null>(null);

type Step = "loading" | "intro" | "connect" | "add" | "profiles" | "home";
const titles = {
  loading: "Family profiles", intro: "Set up ELXIE", connect: "Connect ELXIE",
  profiles: "Who’s playing?", add: "Add your child", home: "Home",
};

async function requestFamily(options: RequestInit): Promise<Family> {
  const response = await fetch("/api/children", { cache: "no-store", ...options });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Couldn’t load profiles.");
  return data;
}

export default function FamilySetup({ parentId, home, children }: {
  parentId: string;
  home: boolean;
  children: (profile: ReactNode) => ReactNode;
}) {
  const ble = useBleConnection();
  const [selectedId, onSelect] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<ProfileList | null>(null);
  const [family, setFamily] = useState<Family>({ children: [] });
  const [step, setStep] = useState<Step>("loading");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [card, setCard] = useState<Card>("A");
  function addChild() {
    setName("");
    setCard(family.children.some(child => child.card === "A") ? "B" : "A");
    go("add");
  }
  const modeKey = "elxie_profile_sim:" + parentId;
  const [simulate, setSimulate] = useState(false);
  function changeMode(enabled: boolean, pairRobot = false) {
    try {
      if (enabled) localStorage.setItem(modeKey, "on");
      else localStorage.removeItem(modeKey);
    } catch {
      if (enabled) {
        setError("Browser storage is unavailable.");
        return;
      }
    }
    if (enabled !== simulate) setSnapshot(null);
    setSimulate(enabled);
    setPair(pairRobot);
    go(existing ? "home" : "add");
  }
  const [pair, setPair] = useState(false);
  const existing = family.children.length > 0;
  const connected = ble.status === "connected" && ble.isHandshakeComplete;
  const connecting = ble.status === "connecting";
  const robotId = connected ? ble.deviceInfo?.deviceId : undefined;

  useEffect(() => {
    const controller = new AbortController();
    requestFamily({ signal: controller.signal }).then(data => {
      if (controller.signal.aborted) return;
      setFamily(data);
      try { setSimulate(localStorage.getItem(modeKey) === "on"); } catch { /* Storage disabled */ }
      setStep(data.children.length ? "home" : "intro");
    }).catch(() => {
      if (!controller.signal.aborted) setError("Couldn’t load your profiles. Check your connection and try again.");
    });
    return () => controller.abort();
  }, [attempt, modeKey]);

  function go(next: Step) {
    setError("");
    setStep(next);
  }

  async function save(method: "POST" | "PATCH") {
    setBusy(true);
    setError("");
    try {
      const data = await requestFamily({
        method, headers: { "Content-Type": "application/json" },
        body: JSON.stringify(method === "PATCH" ? { robotId } : { name, card, robotId: pair ? robotId : undefined }),
      });
      setSnapshot(null);
      setFamily(data);
      setName("");
      setPair(false);
      go(method === "POST" ? "profiles" : "home");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn’t save. Try again.");
    } finally {
      setBusy(false);
    }
  }

  async function connect() {
    setError("");
    if (!window.isSecureContext || !("bluetooth" in navigator)) {
      setError("Bluetooth needs HTTPS and a compatible browser. Try Chrome on Android or desktop.");
      return;
    }
    try {
      await ble.connect();
    } catch (e) {
      setError(e instanceof DOMException && e.name === "NotFoundError"
        ? "No robot selected. Choose your ELXIE to connect."
        : "Couldn’t connect. Keep ELXIE nearby and check that Bluetooth is on.");
    }
  }

  if (!home) {
    const child = family.children.find(item => item.childId === selectedId)
      ?? activeChild(family.children, snapshot?.activeCardId ?? null);
    return <ExplorerContext.Provider value={child ?? null}>{children(null)}</ExplorerContext.Provider>;
  }

  const back = step === "connect" ? (existing ? "home" : "intro")
    : step === "add" ? (existing ? "profiles" : "connect") : null;
  const progress = ["intro", "connect", "add"].indexOf(step);
  const face = step === "connect" ? (connected ? "excited" : connecting ? "thinking" : error ? "confused" : "curious")
    : "curious";
  let content: ReactNode;
  switch (step) {
    case "loading":
      content = error ? <>
        <Button onClick={() => { setError(""); setAttempt(attempt + 1); }}>Try again</Button>
        <Button variant="outline" onClick={() => go("home")}>Continue without a profile</Button>
      </> : <p role="status">Loading profiles…</p>;
      break;
    case "intro":
      content = <>
        <ol className={styles.steps}>
          <li>Connect ELXIE now or later.</li>
          <li>Name your child’s profile and choose a card.</li>
          <li>Tap their card to start playing.</li>
        </ol>
        <Button onClick={() => go("connect")}>Let’s start</Button>
      </>;
      break;
    case "connect":
      content = connected ? <>
        <h2 className="elxie-section-title">Connected to {ble.deviceName}</h2>
        {!robotId && <p>ELXIE didn’t report a device ID. You can still set up a profile.</p>}
        {existing && robotId && family.robotId && family.robotId !== robotId && <p>This will replace the saved robot for your family.</p>}
        <Button disabled={busy} onClick={() => {
          if (existing && robotId) return void save("PATCH");
          changeMode(false, !!robotId);
        }}>{existing && robotId ? "Use this ELXIE" : "Continue"}</Button>
        <Button disabled={busy} variant="outline" onClick={ble.disconnect}>Disconnect</Button>
      </> : <>
        <p role="status">{connecting ? "Choose ELXIE in the Bluetooth window and wait for the connection."
          : "Turn on Bluetooth and keep your robot nearby. Choose ELXIE when your browser asks."}</p>
        <Button disabled={connecting} icon={<Bluetooth />} onClick={connect}>
          {connecting ? "Connecting…" : error ? "Try again" : "Find ELXIE"}
        </Button>
        {!existing && <Button disabled={connecting} variant="outline" onClick={() => changeMode(false)}>Connect later</Button>}
        <Button disabled={connecting} variant="ghost" onClick={() => changeMode(true)}>Use robot simulator</Button>
      </>;
      break;
    case "add":
      content = <form className="elxie-stack" onSubmit={event => { event.preventDefault(); void save("POST"); }}>
        <p>Up to two children can share ELXIE. Each child has their own profile card.</p>
        <label>Child’s name or nickname
          <input required maxLength={14} autoComplete="off" value={name} onChange={event => setName(event.target.value)} />
        </label>
        <CardChoice profiles={family.children} value={card} onChange={setCard} />
        <p className="elxie-caption">{simulate ? "The simulator will register this card automatically." :
          "This card will register when a compatible ELXIE connects."}</p>
        <Button type="submit" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Save profile"}</Button>
      </form>;
      break;
    case "profiles":
      return <main className={`elxie-theme elxie-screen ${styles.screen}`}>
        <div className={`elxie-stack ${styles.panel}`}>
          <div className="elxie-modal-heading">
            <IconButton label="Back to Home" variant="ghost" icon={<ArrowLeft />} onClick={() => go("home")} />
            <SettingsLock />
          </div>
          <Image loading="eager" src="/brand/elxie-happy.svg" width={200} height={150} alt="" unoptimized
            className={`${auth.robot} ${styles.robot}`} />
          <h1 className="elxie-title text-center">Who’s playing?</h1>
          <PlayerCards profiles={family.children} onPick={id => { onSelect(id); go("home"); }} onAdd={addChild} />
          <p className="elxie-caption text-center">Tap a card to open a profile. Insert the matching card in ELXIE to switch players on the robot.</p>
        </div>
      </main>;
    case "home":
      return children(<>
        {error && <p role="alert">{error}</p>}
        {existing ? <ProfileHome key={simulate ? "sim" : "live"} parentId={parentId} family={family} simulate={simulate}
          snapshot={snapshot} setSnapshot={setSnapshot}
          selectedId={selectedId} onSwitch={() => go("profiles")}
          onAdd={addChild} />
          : <div className="elxie-modal-heading"><Button variant="outline" onClick={() => { go("loading"); setAttempt(attempt + 1); }}>Reload profiles</Button><SettingsLock /></div>}
      </>);
  }

  return <main className={`elxie-theme elxie-screen ${styles.screen}`}>
    <div className={`elxie-stack ${styles.panel}`}>
      <header>
        {back ? <IconButton variant="ghost" disabled={busy || connecting} label="Back" icon={<ArrowLeft />} onClick={() => go(back)} /> : <span />}
        <h1 aria-live="polite">{titles[step]}</h1>
        <SettingsLock />
      </header>
      {progress >= 0 && !existing && <div className={styles.dots} role="img" aria-label={`Step ${progress + 1} of 3`}>
        {[0,1,2].map(index => <i key={index} data-active={index === progress} />)}
      </div>}
      {step !== "add" && <Image loading="eager" src={`/brand/elxie-${face}.svg`} width={220} height={165} alt="" unoptimized
        className={`${auth.robot} ${styles.robot}`} />}
      {error && <p role="alert">{error}</p>}
      {content}
    </div>
  </main>;
}
