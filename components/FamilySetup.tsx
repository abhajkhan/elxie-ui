"use client";

import { createContext, useEffect, useState, type ReactNode } from "react";
import Image from "next/image";
import { SettingsLock } from "./SettingsAccess";
import { ArrowLeft, Bluetooth } from "lucide-react";
import { useBleConnection } from "@/context/BleContext";
import { bleErrorMessage } from "@/lib/ble/errors";
import { CardChoice, ProfilePicker } from "./ProfileCards";
import { cards, activeChildPrompt, resolveActiveChild, type Card, type Child, type Family } from "@/lib/family";
import { Button, IconButton } from "./ui/primitives";
import ProfileHome from "./ProfileHome";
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
  const [seenSelection, setSeenSelection] = useState("");
  const [dismissedSwitch, setDismissedSwitch] = useState(ble.companionSwitch);
  const existing = family.children.length > 0;
  const connected = ble.status === "connected";
  const connecting = ble.status === "connecting";
  const identity = ble.companion?.companion;
  const activeChild = resolveActiveChild(family, identity);
  const selection = identity ? `${identity.robotId}/${identity.generation}/${identity.selectionRevision}` : "";
  const currentStep = connected && selection && selection !== seenSelection && step !== "loading" ? "home" : step;
  const selectedChild = connected ? activeChild : family.children.find(child => child.childId === selectedId) ?? null;
  const prompt = connected ? ble.companionError ?? activeChildPrompt(family, identity) : null;

  useEffect(() => {
    const controller = new AbortController();
    requestFamily({ signal: controller.signal }).then(data => {
      if (controller.signal.aborted) return;
      setFamily(data);
      setStep(data.children.length ? "home" : "intro");
    }).catch(() => {
      if (!controller.signal.aborted) setError("Couldn’t load your profiles. Check your connection and try again.");
    });
    return () => controller.abort();
  }, [attempt, parentId]);

  function go(next: Step) {
    setError("");
    setSeenSelection(selection);
    setStep(next);
  }

  async function save() {
    setBusy(true);
    setError("");
    try {
      const data = await requestFamily({
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, card }),
      });
      setFamily(data);
      onSelect(data.children.find(child => child.card === card)?.childId ?? null);
      setName("");
      go("home");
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
      setError(bleErrorMessage(e));
    }
  }

  const switchPopup = connected && activeChild && ble.companionSwitch > dismissedSwitch && <div role="dialog" aria-modal="true" aria-label="Profile switched">
          <p>ELXIE switched to {activeChild.name}.</p>
          <Button onClick={() => setDismissedSwitch(ble.companionSwitch)}>Continue</Button>
        </div>;

  if (!home) {
    return <ExplorerContext.Provider value={selectedChild}>{prompt && <p role="status">{prompt}</p>}{switchPopup}{children(null)}</ExplorerContext.Provider>;
  }

  const back = currentStep === "connect" ? (existing ? "profiles" : "intro")
    : currentStep === "add" ? (existing ? "profiles" : "connect") : null;
  const progress = ["intro", "connect", "add"].indexOf(currentStep);
  const face = currentStep === "connect" ? (connected ? "excited" : connecting ? "thinking" : error ? "confused" : "curious")
    : "curious";
  let content: ReactNode;
  switch (currentStep) {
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
          <li>Name your child’s profile and choose their physical card.</li>
          <li>Insert the matching card into ELXIE to select a linked profile.</li>
        </ol>
        <Button onClick={() => go("connect")}>Let’s start</Button>
      </>;
      break;
    case "connect":
      content = connected ? <>
        <h2 className="elxie-section-title">Connected to {ble.deviceName}</h2>
        {prompt && <p role="status">{prompt}</p>}
        <Button disabled={busy} onClick={() => go(existing ? "home" : "add")}>Continue</Button>
        <Button disabled={busy} variant="outline" onClick={ble.disconnect}>Disconnect</Button>
      </> : <>
        <p role="status">{connecting ? "Choose ELXIE in the Bluetooth window and wait for the connection."
          : "Turn on Bluetooth and keep your robot nearby. Choose ELXIE when your browser asks."}</p>
        <Button disabled={connecting} icon={<Bluetooth />} onClick={connect}>
          {connecting ? "Connecting…" : error ? "Try again" : "Find ELXIE"}
        </Button>
        {!existing && <Button disabled={connecting} variant="outline" onClick={() => { go("add"); }}>Connect later</Button>}
      </>;
      break;
    case "add":
      content = <form className={`elxie-stack ${styles.profileForm}`} onSubmit={event => { event.preventDefault(); void save(); }}>
        <p>Two children can share ELXIE. Each needs their own profile card.</p>
        <label>Child’s name or nickname
          <input required maxLength={14} autoComplete="off" placeholder="Enter a name" value={name} onChange={event => setName(event.target.value)} />
        </label>
        <CardChoice profiles={family.children} value={card} onChange={setCard} />
        <p className={styles.registration}>Save the profile for the {cards[card]} card. ELXIE must confirm the physical card link before it can use this profile.</p>
        <Button className={styles.saveProfile} type="submit" disabled={busy || !name.trim()}>{busy ? "Saving…" : "Save profile"}</Button>
      </form>;
      break;
    case "profiles":
      return <ProfilePicker profiles={family.children} onBack={() => go("home")}
        onPick={id => { onSelect(id); go("home"); }} onAdd={addChild}
        onConnect={!identity || identity.robotId !== family.robotId ? () => go("connect") : undefined} />;
    case "home":
      return children(<>
        {error && <p role="alert">{error}</p>}
        {prompt && <p role="status">{prompt}</p>}
        {switchPopup}
        {existing ? <ProfileHome family={family}
          selectedId={selectedChild?.childId ?? null} onSwitch={() => go("profiles")}
          onAdd={addChild} />
          : <div className="elxie-modal-heading"><Button variant="outline" onClick={() => { go("loading"); setAttempt(attempt + 1); }}>Reload profiles</Button><SettingsLock /></div>}
      </>);
  }

  return <main className={`elxie-theme elxie-screen ${styles.screen}`} data-step={currentStep}>
    <div className={`elxie-stack ${styles.panel}`}>
      <header>
        {back ? <IconButton variant="ghost" disabled={busy || connecting} label="Back" icon={<ArrowLeft />} onClick={() => go(back)} /> : <span />}
        <h1 aria-live="polite">{titles[currentStep]}</h1>
      </header>
      {progress >= 0 && !existing && <div className={styles.dots} role="img" aria-label={`Step ${progress + 1} of 3`}>
        {[0,1,2].map(index => <i key={index} data-active={index === progress} />)}
      </div>}
      {currentStep !== "add" && <Image loading="eager" src={`/brand/elxie-${face}.svg`} width={220} height={165} alt="" unoptimized
        className={`${auth.robot} ${styles.robot}`} />}
      {error && <p role="alert">{error}</p>}
      {content}
    </div>
  </main>;
}
