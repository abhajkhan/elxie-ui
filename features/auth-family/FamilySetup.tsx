"use client";

import { createContext, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ArrowLeft, Bluetooth } from "lucide-react";
import MissionProgress from "@/components/MissionProgress";
import ProfileHome from "@/components/ProfileHome";
import { SettingsLock } from "@/components/SettingsAccess";
import { Button, IconButton } from "@/components/ui/primitives";
import { useBleConnection } from "@/context/BleContext";
import { bleErrorCode, bleErrorMessage } from "@/lib/ble/errors";
import { activeChildPrompt, activeSelectionKind, cardLabel, resolveActiveChild, robotCards, type Card, type Child, type Family } from "@/lib/domain/family";
import { CardChoice, ProfilePicker } from "./ProfileCards";
import auth from "@/components/ui/AuthScreen.module.css";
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
const NEW_CHILD = "new";
const TAP_WAIT_MS = 30_000;
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function requestFamily(options: RequestInit): Promise<Family & { childId?: string }> {
  const response = await fetch("/api/children", { cache: "no-store", ...options });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Couldn’t load profiles.");
  return data;
}

export default function FamilySetup({ parentId, home, children }: {
  parentId: string;
  home: boolean;
  children: (profile: ReactNode, messages?: ReactNode) => ReactNode;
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
  const [linkChild, setLinkChild] = useState<string>(NEW_CHILD);
  const [detected, setDetected] = useState<{ linkId: string; cardId: string; robotId: string } | null>(null);
  const [waitingTap, setWaitingTap] = useState(false);
  const detectRun = useRef(0);
  const [linkStatus, setLinkStatus] = useState("");
  const [restartChild, setRestartChild] = useState<string | null>(null);
  const recovering = useRef(false);
  const recoveryKey = useRef("");
  function addChild(childId = NEW_CHILD) {
    if (busy) return;
    detectRun.current++;
    setWaitingTap(false);
    setDetected(null);
    setName("");
    setLinkChild(childId);
    setCard("A");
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
  const selectionKind = activeSelectionKind(displayFamily, identity);
  // Initial state and every profile.changed: no active child opens Add child; any other
  // selection opens Home, which shows the matching child or the occupied message.
  const selection = identity ? `${identity.robotId}/${identity.generation}/${identity.selectionRevision}/${identity.activeProfileId}` : "";
  const currentStep = connected && selection && selection !== seenSelection && step !== "loading" && step !== "add" && !busy
    ? (selectionKind === "none" && !fixture ? "add" : "home") : step;
  const selectedChild = connected ? activeChild : family.children.find(child => child.childId === selectedId && child.robotRegistration === "confirmed") ?? null;
  const homeChild = connected ? activeChild
    : family.children.find(child => child.childId === selectedId)
      ?? family.children.find(child => child.robotRegistration === "confirmed")
      ?? family.children[0];
  // Connect resolves only after the state read when profile.active is advertised, so a
  // connected robot without companion state is firmware without child-profile support.
  const prompt = connected ? ble.companionError ?? (identity ? activeChildPrompt(displayFamily, identity)
    : `This ELXIE${ble.firmwareVersion ? ` (firmware ${ble.firmwareVersion})` : ""} doesn’t report child profiles. Connect the robot running the updated firmware, or update this one.`) : null;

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
  // Keep the screen an automatic selection change opened while an action runs.
  function pin() {
    setSeenSelection(selection);
    setStep(currentStep);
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

  // Confirm only after the robot returns the reserved profile and card IDs.
  async function finishLink(child: Child) {
    const latest = await requestFamily({});
    const current = latest.children.find(item => item.childId === child.childId);
    if (!current || current.profileLink?.linkId !== child.profileLink?.linkId) throw new Error("Profiles changed. Reload and retry the link.");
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
    setLinkStatus(`${child.name} is linked to the ${cardLabel(receipt.cardId)}.`);
    setRestartChild(null);
    ble.retryMissionSync();  // refresh the account roster used for progress sync
  }

  // Replay the saved commit, never infer success from a selected ID or a fixture cache.
  useEffect(() => {
    if (!connected) { recoveryKey.current = ""; return; }
    if (!identity || !ble.profileLinkSupported || fixture) return;
    const key = `${parentId}/${identity.robotId}`;
    if (busy || step === "loading" || recoveryKey.current === key || recovering.current) return;
    recoveryKey.current = key;
    recovering.current = true;
    setBusy(true);
    void (async () => {
      try {
        const latest = await requestFamily({});
        setFamily(latest);
        // Replay only this robot's uncertain commits; the robot answers a committed link again.
        for (const child of latest.children.filter(child => child.robotRegistration === "pending" && child.profileLink?.robotId === identity.robotId)) {
          try { await finishLink(child); }
          catch (e) { linkError(e, child.childId); break; }
        }
      } catch (e) { linkError(e); }
    })().finally(() => { recovering.current = false; setBusy(false); });
    // Reload and recover once per connection; explicit buttons handle further retries.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, identity?.robotId, family, ble.profileLinkSupported, parentId, busy, step]);

  // Touch enrollment: a begin without a card opens the robot's short touch window. Keep asking
  // until the tap presents a card, the window closes, or the parent cancels. A tap saves nothing.
  async function detectCard() {
    pin();
    const run = ++detectRun.current;
    setBusy(true); setError(""); setDetected(null); setWaitingTap(false);
    try {
      if (!identity) throw new Error("Connect ELXIE first.");
      const robotId = identity.robotId;
      const deadline = Date.now() + TAP_WAIT_MS;
      for (;;) {
        try {
          const result = await ble.beginProfileLink(robotId);
          if (run !== detectRun.current) return;
          setDetected({ ...result, robotId });
          setLinkStatus(`Read the ${cardLabel(result.cardId)}. ${linkChild === NEW_CHILD ? "Enter the child’s name, then link." : "Link to save it on ELXIE."}`);
          return;
        } catch (e) {
          if (run !== detectRun.current) return;
          if (bleErrorCode(e) !== "CARD_NOT_PRESENT" || Date.now() > deadline) throw e;
          setWaitingTap(true);
          setLinkStatus("Waiting for a tap… Tap ELXIE’s head once.");
          await sleep(800);
          if (run !== detectRun.current) return;
        }
      }
    } catch (e) { if (run === detectRun.current) linkError(e); }
    finally { if (run === detectRun.current) { setWaitingTap(false); setBusy(false); } }
  }

  function cancelDetect() {
    detectRun.current++;
    setWaitingTap(false);
    setDetected(null);
    setBusy(false);
    setLinkStatus("Card detection cancelled. ELXIE releases the card when its short window ends or on disconnect.");
  }

  async function reserveAndLink(child: Child, found: { linkId: string; cardId: string; robotId: string }) {
    const data = await patch({ action: "reserveLink", robotId: found.robotId, childId: child.childId,
      linkId: found.linkId, cardId: found.cardId, previousLinkId: child.profileLink?.linkId });
    setFamily(data);
    const reserved = data.children.find(item => item.childId === child.childId);
    if (!reserved?.profileLink || reserved.profileLink.linkId !== found.linkId || reserved.profileLink.robotId !== found.robotId) {
      throw new Error("Profiles changed. Reload and start the card detection again.");
    }
    await finishLink(reserved);
  }

  async function linkExisting(child: Child) {
    setBusy(true); setError("");
    try { await finishLink(child); }
    catch (e) { linkError(e, child.childId); }
    finally { setBusy(false); }
  }

  async function save() {
    pin();
    setBusy(true); setError("");
    let savedChild: Child | undefined;
    try {
      if (connected && (!detected || detected.robotId !== identity?.robotId || !ble.profileLinkSupported)) {
        throw new Error("Detect a card on ELXIE before linking.");
      }
      if (linkChild === NEW_CHILD) {
        const data = await requestFamily({
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name, card: detected ? robotCards[detected.cardId] ?? card : card }),
        });
        savedChild = data.children.find(child => child.childId === data.childId);
        if (!savedChild) throw new Error("Couldn’t save the child. Reload and try again.");
        setFamily(data);
      } else {
        savedChild = family.children.find(child => child.childId === linkChild);
        if (!savedChild) throw new Error("Choose a child to link.");
      }
      if (connected && detected) await reserveAndLink(savedChild, detected);
      else setLinkStatus("Profile saved as pending. Connect ELXIE and link a card before play.");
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

  const switchMessage = connected && activeChild && ble.companionSwitch > dismissedSwitch
    ? `ELXIE switched to ${activeChild.name}.` : null;
  const dismissSwitch = () => setDismissedSwitch(ble.companionSwitch);

  if (!home) {
    const switchPopup = switchMessage && <div role="dialog" aria-modal="true" aria-label="Profile switched">
      <p>{switchMessage}</p>
      <Button onClick={dismissSwitch}>Continue</Button>
    </div>;
    return <ExplorerContext.Provider value={selectedChild}>{prompt && <p role="status">{prompt}</p>}{switchPopup}{children(null)}</ExplorerContext.Provider>;
  }

  const messages = <>
    {fixture && <p>Development fixture · Use USB serial to switch cards.</p>}
    {prompt && <p role="status">{prompt}</p>}
    {switchMessage && <div className="elxie-stack">
      <p role="status">{switchMessage}</p>
      <Button variant="outline" onClick={dismissSwitch}>Dismiss profile switch message</Button>
    </div>}
    {!fixture && linkStatus && <p role="status">{linkStatus}</p>}
    {!fixture && family.children.filter(child => child.robotRegistration === "pending").map(child => <div className="elxie-stack" key={child.childId}>
      <p>{child.name} · Card link pending</p>
      {connected && child.profileLink && child.profileLink.robotId === identity?.robotId && <Button disabled={busy || !ble.profileLinkSupported}
        onClick={() => linkExisting(child)}>Retry confirmation</Button>}
      {connected && (restartChild === child.childId || child.profileLink?.robotId !== identity?.robotId) && <Button disabled={busy || !ble.profileLinkSupported} variant="outline"
        onClick={() => addChild(child.childId)}>Detect a card and start a new link</Button>}
      {!connected && <Button disabled={busy} onClick={() => go("connect")}>Connect to link card</Button>}
      {connected && !ble.profileLinkSupported && <p>This firmware does not advertise profile.link. Update ELXIE’s firmware.</p>}
    </div>)}
    {homeChild?.robotRegistration === "confirmed"
      ? <MissionProgress robotId={homeChild.profileLink?.robotId ?? displayFamily.robotId} profileId={homeChild.robotProfileId} />
      : <p role="status">{ble.missionStatus}</p>}
  </>;

  if (fixture) {
    return children(<ProfileHome family={displayFamily} selectedId={homeChild?.childId ?? null} />, messages);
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
          <li>Add your child, then tap ELXIE’s head once to link a card.</li>
          <li>Tap ELXIE’s head at the home screen to switch between two linked children.</li>
        </ol>
        <Button onClick={() => go("connect")}>Let’s start</Button>
      </>;
      break;
    case "connect":
      content = connected ? <>
        <h2 className="elxie-section-title">Connected to {ble.deviceName}</h2>
        {prompt && <p role="status">{prompt}</p>}
        <Button disabled={busy} onClick={() => go(selectionKind === "none" ? "add" : "home")}>Continue</Button>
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
    case "add": {
      const choosing = linkChild !== NEW_CHILD;
      content = <form className={`elxie-stack ${styles.profileForm}`} onSubmit={event => { event.preventDefault(); void save(); }}>
        <p>Each ELXIE can link two children. Your account can have more.</p>
        {connected && existing && <label>Child to link
          <select disabled={busy} value={linkChild} onChange={event => setLinkChild(event.target.value)}>
            <option value={NEW_CHILD}>New child</option>
            {family.children.map(child => <option key={child.childId} value={child.childId}>
              {child.name}{child.robotRegistration === "confirmed" && child.profileLink?.robotId === identity?.robotId ? " · linked on this ELXIE" : ""}
            </option>)}
          </select>
        </label>}
        {(!connected || !choosing) && <label>Child’s name or nickname
          <input disabled={busy} required maxLength={14} autoComplete="off" placeholder="Enter a name" value={name} onChange={event => setName(event.target.value)} />
        </label>}
        {connected ? <>
          <p>Detect a card, then tap ELXIE’s head once. ELXIE uses its next free card: Owl (12), then Turtle (13).</p>
          {waitingTap ? <>
            <p role="status">Waiting for a tap… Tap ELXIE’s head once.</p>
            <Button type="button" variant="outline" onClick={cancelDetect}>Cancel</Button>
          </> : <Button type="button" disabled={busy || !ble.profileLinkSupported} onClick={detectCard}>
            {detected ? "Detect card again" : "Detect card"}
          </Button>}
          {detected && <p role="status">Card read: {cardLabel(detected.cardId)}. Not saved yet.</p>}
          {!ble.profileLinkSupported && <p role="status">This firmware does not advertise profile.link. Update ELXIE’s firmware.</p>}
        </> : <>
          <CardChoice value={card} onChange={setCard} />
          <p className={styles.registration}>ELXIE must confirm a card link before it can use this profile.</p>
        </>}
        <Button className={styles.saveProfile} type="submit"
          disabled={busy || (!choosing && !name.trim()) || (connected && !detected)}>
          {busy && !waitingTap ? "Linking…" : connected ? "Link card" : "Save pending profile"}</Button>
      </form>;
      break;
    }
    case "profiles":
      return <ProfilePicker profiles={family.children} onBack={() => go("home")}
        onPick={id => { onSelect(id); go("home"); }} onAdd={() => addChild()}
        onConnect={!connected ? () => go("connect") : undefined} />;
    case "home":
      return children(<>
        {error && <p role="alert">{error}</p>}
        {connected && (selectionKind === "none" || selectionKind === "unmatched") &&
          <Button disabled={busy} onClick={() => addChild()}>Add or link a child</Button>}
        {existing ? <ProfileHome family={family}
          selectedId={homeChild?.childId ?? null} onSwitch={() => { if (!busy) go("profiles"); }}
          onAdd={connected ? () => addChild() : undefined} />
          : <div className="elxie-modal-heading"><Button variant="outline" onClick={() => { go("loading"); setAttempt(attempt + 1); }}>Reload profiles</Button><SettingsLock /></div>}
      </>, messages);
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
