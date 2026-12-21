"use client";

import { createContext, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { SettingsLock } from "./SettingsAccess";
import { ArrowLeft, Bluetooth } from "lucide-react";
import { useBleConnection } from "@/context/BleContext";
import { bleErrorCode, bleErrorMessage } from "@/lib/ble/errors";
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

const fixtureFamily: Family = {
  robotId: "4242001",
  children: [
    { childId: "fixture-maya", robotProfileId: "101", name: "Maya", card: "A", robotRegistration: "confirmed" },
    { childId: "fixture-arun", robotProfileId: "202", name: "Arun", card: "B", robotRegistration: "confirmed" },
  ],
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
  const [detected, setDetected] = useState<{ linkId: string; cardId: string; robotId: string } | null>(null);
  const [linkStatus, setLinkStatus] = useState("");
  const [restartChild, setRestartChild] = useState<string | null>(null);
  const recovering = useRef(false);
  const recoveryKey = useRef("");
  function addChild() {
    if (busy) return;
    setDetected(null);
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
  const fixture = process.env.NODE_ENV === "development" && connected && identity?.robotId === fixtureFamily.robotId;
  const displayFamily = fixture ? fixtureFamily : family;
  const activeChild = resolveActiveChild(displayFamily, identity);
  const selection = identity ? `${identity.robotId}/${identity.generation}/${identity.selectionRevision}` : "";
  const currentStep = connected && existing && selection && selection !== seenSelection && step !== "loading" && step !== "add" && !busy ? "home" : step;
  const selectedChild = connected ? activeChild : family.children.find(child => child.childId === selectedId && child.robotRegistration === "confirmed") ?? null;
  const prompt = connected ? ble.companionError ?? activeChildPrompt(displayFamily, identity) : null;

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

  async function patch(body: object) {
    return requestFamily({ method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  }

  function linkError(e: unknown, childId?: string) {
    const code = bleErrorCode(e);
    if (childId && (code === "LINK_EXPIRED" || code === "CARD_CHANGED")) setRestartChild(childId);
    setError(code === "UNEXPECTED" && e instanceof Error ? e.message : bleErrorMessage(e));
    setLinkStatus("Link not confirmed. Play stays unavailable for this child. Retry after checking the card and connection.");
  }

  async function finishLink(child: Child) {
    const latest = await requestFamily({});
    const current = latest.children.find(item => item.childId === child.childId);
    if (!current || latest.robotId !== child.profileLink?.robotId) throw new Error("Reload the family’s paired profile before retrying.");
    if (current.robotRegistration === "confirmed") { setFamily(latest); return; }
    child = current;
    const link = child.profileLink;
    if (!link || !child.robotProfileId) throw new Error("Detect the physical card to reserve its link first.");
    setLinkStatus(`Confirming ${child.name}’s physical card link…`);
    const receipt = await ble.linkProfile(link.robotId, {
      linkId: link.linkId, profileId: child.robotProfileId, name: link.name,
    }, link.cardId);
    const confirmed = await patch({ action: "confirmLink", childId: child.childId, robotId: link.robotId,
      linkId: link.linkId, profileId: receipt.profileId, cardId: receipt.cardId });
    setFamily(confirmed);
    setLinkStatus(`${child.name}’s card link is confirmed. Insert their card to select them on ELXIE.`);
    setRestartChild(null);
  }

  // Replay the saved commit, never infer success from a selected ID or a fixture cache.
  useEffect(() => {
    if (!connected) { recoveryKey.current = ""; return; }
    if (!identity || family.robotId !== identity.robotId || !ble.profileLinkSupported) return;
    const key = `${parentId}/${identity.robotId}`;
    if (busy || step === "loading" || recoveryKey.current === key || recovering.current) return;
    recoveryKey.current = key;
    recovering.current = true;
    setBusy(true);
    void (async () => {
      try {
        const latest = await requestFamily({});
        setFamily(latest);
        if (latest.robotId !== identity.robotId) throw new Error("This robot is not paired with your family.");
        for (const child of latest.children.filter(child => child.robotRegistration === "pending" && child.profileLink)) {
          try { await finishLink(child); }
          catch (e) { linkError(e, child.childId); break; }
        }
      } catch (e) { linkError(e); }
    })().finally(() => { recovering.current = false; setBusy(false); });
    // Reload and recover once per connection; explicit buttons handle further retries.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, identity?.robotId, family, ble.profileLinkSupported, parentId, busy, step]);

  async function detectCard() {
    setBusy(true); setError(""); setDetected(null);
    try {
      if (!identity || family.robotId !== identity.robotId) throw new Error("Connect your family’s paired ELXIE first.");
      const result = await ble.beginProfileLink(identity.robotId);
      setDetected({ ...result, robotId: identity.robotId });
      setLinkStatus("Card detected. Enter the child’s name, then link while keeping this card inserted.");
    } catch (e) { linkError(e); }
    finally { setBusy(false); }
  }

  async function linkExisting(child: Child, restart = false) {
    setBusy(true); setError("");
    try {
      let reserved = child;
      if (!child.profileLink || restart) {
        if (!identity || family.robotId !== identity.robotId) throw new Error("Connect your family’s paired ELXIE first.");
        const result = await ble.beginProfileLink(identity.robotId);
        const data = await patch({ action: "reserveLink", robotId: identity.robotId, childId: child.childId,
          ...result, previousLinkId: child.profileLink?.linkId });
        setFamily(data);
        reserved = data.children.find(item => item.childId === child.childId)!;
      }
      if (reserved.robotRegistration !== "confirmed") await finishLink(reserved);
    } catch (e) { linkError(e, child.childId); }
    finally { setBusy(false); }
  }

  async function save() {
    setBusy(true); setError("");
    let savedChild: Child | undefined;
    try {
      if (connected && (!detected || detected.robotId !== identity?.robotId || !ble.profileLinkSupported)) {
        throw new Error("Detect the physical profile card before linking.");
      }
      let data = await requestFamily({
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, card }),
      });
      savedChild = data.children.find(child => child.card === card)!;
      setFamily(data);
      if (connected && detected && savedChild.robotRegistration !== "confirmed") {
        data = await patch({ action: "reserveLink", childId: savedChild.childId,
          robotId: detected.robotId, linkId: detected.linkId, cardId: detected.cardId });
        setFamily(data);
        savedChild = data.children.find(child => child.childId === savedChild!.childId)!;
        await finishLink(savedChild);
      } else setLinkStatus("Profile saved as pending. Connect ELXIE and link its physical card before play.");
      onSelect(savedChild.childId);
      setName(""); setDetected(null);
      go("home");
    } catch (e) {
      if (savedChild) { setSeenSelection(selection); setStep("home"); }
      linkError(e, savedChild?.childId);
    } finally { setBusy(false); }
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

  if (home && fixture) {
    return children(<>
      <p>Development fixture · Use USB serial to switch cards.</p>
      {prompt && <p role="status">{prompt}</p>}
      {switchPopup}
      <ProfileHome family={displayFamily} selectedId={activeChild?.childId ?? null} />
    </>);
  }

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
        {connected && <>
          <p>Insert the child’s unlinked physical card and keep it inserted until confirmation.</p>
          <Button type="button" disabled={busy || !ble.profileLinkSupported || family.robotId !== identity?.robotId} onClick={detectCard}>
            {detected ? "Detect card again" : "Detect physical card"}
          </Button>
          {!ble.profileLinkSupported && <p role="status">This firmware does not advertise profile.link. Update ELXIE’s firmware.</p>}
          {family.robotId !== identity?.robotId && <p role="status">This robot is not paired with your family. Complete ownership pairing first.</p>}
        </>}
        <label>Child’s name or nickname
          <input disabled={busy || (connected && !detected)} required maxLength={14} autoComplete="off" placeholder="Enter a name" value={name} onChange={event => setName(event.target.value)} />
        </label>
        <CardChoice profiles={family.children} value={card} onChange={setCard} />
        <p className={styles.registration}>Save the profile for the {cards[card]} card. ELXIE must confirm the physical card link before it can use this profile.</p>
        <Button className={styles.saveProfile} type="submit" disabled={busy || !name.trim() || (connected && !detected)}>{busy ? "Linking…" : connected ? "Link physical card" : "Save pending profile"}</Button>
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
        {linkStatus && <p role="status">{linkStatus}</p>}
        {family.children.filter(child => child.robotRegistration === "pending").map(child => <div key={child.childId}>
          <p>{child.name} · Physical card link pending</p>
          <Button disabled={busy || !connected || !ble.profileLinkSupported || family.robotId !== identity?.robotId}
            onClick={() => linkExisting(child)}>{child.profileLink ? "Retry confirmation" : `Link ${child.name}’s card`}</Button>
          {restartChild === child.childId && <Button disabled={busy || !connected} variant="outline"
            onClick={() => linkExisting(child, true)}>Detect card and start a new link</Button>}
          {!connected && <Button disabled={busy} onClick={() => go("connect")}>Connect to link card</Button>}
          {connected && !ble.profileLinkSupported && <p>This firmware does not advertise profile.link. Update ELXIE’s firmware.</p>}
        </div>)}
        {existing ? <ProfileHome family={family}
          selectedId={selectedChild?.childId ?? null} onSwitch={() => { if (!busy) go("profiles"); }}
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
      {linkStatus && <p role="status">{linkStatus}</p>}
      {content}
    </div>
  </main>;
}
