"use client";

import { createContext, useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ArrowLeft, Bluetooth, TriangleAlert } from "lucide-react";
import MissionProgress from "@/components/MissionProgress";
import ProfileHome from "@/components/ProfileHome";
import { Button, IconButton } from "@/components/ui/primitives";
import { useBleConnection } from "@/context/BleContext";
import { bleErrorCode, bleErrorMessage } from "@/lib/ble/errors";
import { TEST_PARENT_ID } from "@/lib/domain/testLogin";
import { MAX_CHILDREN_PER_ROBOT, activeChildPrompt, activeSelectionKind, cardLabel, childRobotId, resolveActiveChild, type Child, type Family } from "@/lib/domain/family";
import { ProfilePicker } from "./ProfileCards";
import auth from "@/components/ui/AuthScreen.module.css";
import styles from "./FamilySetup.module.css";

export const ExplorerContext = createContext<{ child: Child; robotId?: string } | null>(null);

type Step = "loading" | "intro" | "connect" | "add" | "profiles" | "home";
const titles = {
  loading: "Family profiles", intro: "Set up ELXIE", connect: "Connect ELXIE",
  profiles: "Who’s playing?", add: "Link a child", home: "Home",
};

const fixtureFamily: Family = {
  robotId: "4242001",
  children: [
    { childId: "fixture-maya", robotProfileId: "101", name: "Maya", card: "A", robotRegistration: "confirmed" },
    { childId: "fixture-arun", robotProfileId: "202", name: "Arun", card: "B", robotRegistration: "confirmed" },
  ],
};
const NEW_CHILD = "new";
const CARD_WAIT_MS = 30_000;
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function requestFamily(options: RequestInit, robotId?: string): Promise<Family & { childId?: string }> {
  const url = robotId ? `/api/children?robotId=${encodeURIComponent(robotId)}` : "/api/children";
  const response = await fetch(url, { cache: "no-store", ...options });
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
  const [roster, setFamily] = useState<Family>({ children: [] });
  const [step, setStep] = useState<Step>("loading");
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState("");
  const [linkChild, setLinkChild] = useState<string>(NEW_CHILD);
  const [detected, setDetected] = useState<{ linkId: string; cardId: string; robotId: string } | null>(null);
  const [waitingCard, setWaitingCard] = useState(false);
  const detectRun = useRef(0);
  const [linkNotice, setLinkNotice] = useState<{ robotId?: string; text: string }>();
  const recovering = useRef(false);
  const recoveryKey = useRef("");
  function addChild(childId = NEW_CHILD) {
    if (busy) return;
    detectRun.current++;
    setWaitingCard(false);
    setDetected(null);
    setName("");
    setLinkChild(childId);
    go("add");
  }
  const [seenSelection, setSeenSelection] = useState("");
  const [dismissedSwitch, setDismissedSwitch] = useState(ble.companionSwitch);
  const connected = ble.status === "connected";
  const testLogin = parentId === TEST_PARENT_ID; // no account, so no profiles
  const connecting = ble.status === "connecting";
  const identity = ble.companion?.companion;
  const robotId = connected ? identity?.robotId : undefined;
  const linkStatus = linkNotice?.robotId === robotId ? linkNotice?.text : undefined;
  const fixture = process.env.NODE_ENV === "development" && connected && identity?.robotId === fixtureFamily.robotId;
  const family = !connected || (robotId && roster.robotId === robotId) ? roster : { children: [] };
  const existing = family.children.length > 0;
  const rosterLoading = robotId && !fixture && roster.robotId !== robotId;
  const displayFamily = fixture ? fixtureFamily : family;
  const activeChild = resolveActiveChild(displayFamily, identity);
  const selectionKind = activeSelectionKind(displayFamily, identity);
  // A saved link can already be active on the robot while its cloud confirmation is pending.
  const pendingActiveLink = !!identity && family.children.some(child => child.robotRegistration === "pending" &&
    child.robotProfileId === identity.activeProfileId && child.profileLink?.robotId === identity.robotId);
  const occupied = connected && !rosterLoading && !fixture && selectionKind === "unmatched" && !pendingActiveLink;
  // With no active child, open Add child. Matched selections return to Home.
  const selection = identity ? `${identity.robotId}/${identity.generation}/${identity.selectionRevision}/${identity.activeProfileId}` : "";
  let currentStep = step;
  if (ble.testRobot || testLogin) currentStep = step === "profiles" ? "profiles" : "home"; // no profiles to set up
  else if (rosterLoading) currentStep = "loading";
  else if (connected && selection && selection !== seenSelection && step !== "loading" && step !== "add" && !busy) {
    currentStep = selectionKind === "none" && !fixture ? "add" : "home";
  } else if (step === "add" && !robotId) currentStep = "connect";
  const canCreate = family.children.length < MAX_CHILDREN_PER_ROBOT;
  const linkable = family.children.filter(child => child.robotRegistration === "pending" || selectionKind === "none");
  const childToLink = linkable.find(child => child.childId === linkChild)
    ?? (!canCreate ? linkable[0] : undefined);
  const canLink = connected && !rosterLoading && !!robotId && ble.profileLinkSupported && selectionKind !== "unmatched";
  const homeChild = connected ? activeChild
    : family.children.find(child => child.childId === selectedId)
      ?? family.children.find(child => child.robotRegistration === "confirmed")
      ?? family.children[0];
  // Connect resolves only after the state read when profile.active is advertised, so a
  // connected robot without companion state is firmware without child-profile support.
  const prompt = ble.testRobot ? "Test robot · progress is not saved."
    : testLogin ? (connected ? "Test login · Sign in to use this ELXIE’s child profiles." : null) : connected ? ble.companionError ?? (identity ? (pendingActiveLink
    ? "ELXIE’s selected card is waiting for link confirmation." : activeChildPrompt(displayFamily, identity))
    : `This ELXIE${ble.firmwareVersion ? ` (firmware ${ble.firmwareVersion})` : ""} doesn’t report child profiles. Connect the robot running the updated firmware, or update this one.`) : null;

  useEffect(() => {
    if (fixture || testLogin) return;
    const controller = new AbortController();
    const key = `elxie_profile_robot_${parentId}`;
    let requestedRobot = robotId;
    if (!connected) {
      try { requestedRobot = localStorage.getItem(key) ?? undefined; } catch {}
    }
    requestFamily({ signal: controller.signal }, requestedRobot).then(data => {
      if (controller.signal.aborted) return;
      setFamily(data);
      if (data.robotId && data.children.length) {
        try { localStorage.setItem(key, data.robotId); } catch {}
      }
      setError("");
      setLinkNotice(undefined);
      setDetected(null);
      setWaitingCard(false);
      setLinkChild(NEW_CHILD);
      setName("");
      setSeenSelection("");
      setStep(previous => previous === "loading" || previous === "add"
        ? (data.children.length || robotId ? "home" : "intro") : previous);
    }).catch(() => {
      if (!controller.signal.aborted) setError("Couldn’t load your profiles. Check your connection and try again.");
    });
    return () => controller.abort();
  }, [attempt, connected, fixture, testLogin, parentId, robotId]);

  function updateRoster(next: Family) {
    setFamily(previous => previous.robotId === next.robotId ? next : previous);
  }

  function setLinkStatus(text: string) {
    setLinkNotice({ robotId, text });
  }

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

  function linkError(e: unknown) {
    const code = bleErrorCode(e);
    setError(code === "UNEXPECTED" && e instanceof Error ? e.message : bleErrorMessage(e));
    setLinkStatus("Link not confirmed. Play stays unavailable for this child. Retry after checking the card and connection.");
  }

  // Confirm only after the robot returns the reserved profile and card IDs.
  async function finishLink(child: Child) {
    const linkRobot = child.profileLink?.robotId;
    if (!linkRobot) throw new Error("Detect the physical card to reserve its link first.");
    const latest = await requestFamily({}, linkRobot);
    const current = latest.children.find(item => item.childId === child.childId);
    if (!current || current.profileLink?.linkId !== child.profileLink?.linkId) throw new Error("Profiles changed. Reload and retry the link.");
    if (current.robotRegistration === "confirmed") { updateRoster(latest); return; }
    child = current;
    const link = child.profileLink;
    if (!link || !child.robotProfileId) throw new Error("Detect the physical card to reserve its link first.");
    setLinkStatus(`Confirming ${child.name}’s physical card link…`);
    const receipt = await ble.linkProfile(link.robotId, {
      linkId: link.linkId, profileId: child.robotProfileId, name: link.name,
    }, link.cardId);
    const confirmed = await patch({ action: "confirmLink", childId: child.childId, robotId: link.robotId,
      linkId: link.linkId, profileId: receipt.profileId, cardId: receipt.cardId });
    updateRoster(confirmed);
    setLinkStatus(`${child.name} is linked to the ${cardLabel(receipt.cardId)}.`);
    ble.retryMissionSync();  // refresh the account roster used for progress sync
  }

  // Replay the saved commit, never infer success from a selected ID or a fixture cache.
  useEffect(() => {
    if (!connected) { recoveryKey.current = ""; return; }
    if (!identity || rosterLoading || !ble.profileLinkSupported || fixture || occupied) return;
    const key = `${parentId}/${identity.robotId}`;
    if (busy || step === "loading" || recoveryKey.current === key || recovering.current) return;
    recoveryKey.current = key;
    recovering.current = true;
    setBusy(true);
    void (async () => {
      try {
        // Replay only this robot's uncertain commits; the robot answers a committed link again.
        for (const child of family.children.filter(child => child.robotRegistration === "pending" && child.profileLink?.robotId === identity.robotId)) {
          try { await finishLink(child); }
          catch (e) { linkError(e); break; }
        }
      } catch (e) { linkError(e); }
    })().finally(() => { recovering.current = false; setBusy(false); });
    // Reload and recover once per connection; explicit buttons handle further retries.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, identity?.robotId, roster, rosterLoading, ble.profileLinkSupported, parentId, busy, step, fixture, occupied]);

  // Card enrollment: a begin with an empty slot returns CARD_NOT_PRESENT. Keep asking
  // until a player card is in the slot, the wait ends, or the parent cancels. Detecting saves nothing.
  async function detectCard() {
    if (!childToLink) return;
    pin();
    const run = ++detectRun.current;
    setBusy(true); setError(""); setDetected(null); setWaitingCard(false);
    try {
      if (!identity) throw new Error("Connect ELXIE first.");
      const robotId = identity.robotId;
      const deadline = Date.now() + CARD_WAIT_MS;
      for (;;) {
        try {
          const result = await ble.beginProfileLink(robotId);
          if (run !== detectRun.current) return;
          setDetected({ ...result, robotId });
          setLinkStatus(`Read the ${cardLabel(result.cardId)}. Link to save it on ELXIE.`);
          return;
        } catch (e) {
          if (run !== detectRun.current) return;
          if (bleErrorCode(e) !== "CARD_NOT_PRESENT" || Date.now() > deadline) throw e;
          setWaitingCard(true);
          setLinkStatus("Waiting for a card… Put a player card in ELXIE’s card slot.");
          await sleep(800);
          if (run !== detectRun.current) return;
        }
      }
    } catch (e) { if (run === detectRun.current) linkError(e); }
    finally { if (run === detectRun.current) { setWaitingCard(false); setBusy(false); } }
  }

  function cancelDetect() {
    detectRun.current++;
    setWaitingCard(false);
    setDetected(null);
    setBusy(false);
    setLinkStatus("Card detection cancelled.");
  }

  async function reserveAndLink(child: Child, found: { linkId: string; cardId: string; robotId: string }) {
    const data = await patch({ action: "reserveLink", robotId: found.robotId, childId: child.childId,
      linkId: found.linkId, cardId: found.cardId, previousLinkId: child.profileLink?.linkId });
    updateRoster(data);
    const reserved = data.children.find(item => item.childId === child.childId);
    if (!reserved?.profileLink || reserved.profileLink.linkId !== found.linkId || reserved.profileLink.robotId !== found.robotId) {
      throw new Error("Profiles changed. Reload and start the card detection again.");
    }
    await finishLink(reserved);
  }

  async function linkExisting(child: Child) {
    pin();
    setBusy(true); setError("");
    try {
      await finishLink(child);
      setDetected(null);
      go("home");
    }
    catch (e) { linkError(e); }
    finally { setBusy(false); }
  }

  async function save() {
    if (!robotId || !canLink || (!childToLink && !canCreate)) return;
    pin();
    setBusy(true); setError("");
    try {
      if (!childToLink) {
        const data = await requestFamily({
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ robotId, name, card: "A" }),
        });
        const savedChild = data.children.find(child => child.childId === data.childId);
        if (!savedChild) throw new Error("Couldn’t save the child. Reload and try again.");
        updateRoster(data);
        try { localStorage.setItem(`elxie_profile_robot_${parentId}`, robotId); } catch {}
        setLinkChild(savedChild.childId);
        setName("");
        setLinkStatus(savedChild.robotRegistration === "pending" ? "Profile saved. Detect its card to link it to ELXIE." : "This profile is already linked.");
        return;
      }
      if (!detected || detected.robotId !== robotId) throw new Error("Detect a card on ELXIE before linking.");
      await reserveAndLink(childToLink, detected);
      onSelect(childToLink.childId);
      setDetected(null);
      go("home");
    } catch (e) {
      linkError(e);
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

  if (occupied) {
    return <main className={`elxie-theme elxie-screen ${styles.picker} ${styles.occupied}`} data-step="occupied"
      aria-labelledby="occupied-robot-title">
      <div className={`elxie-stack ${styles.players} ${styles.occupiedContent}`}>
        <h1 id="occupied-robot-title">This ELXIE is occupied</h1>
        <div className={styles.occupiedRobot} aria-hidden="true">
          <Image src="/brand/elxie-confused.svg" width={200} height={150} alt="" loading="eager" unoptimized />
          <span className={styles.occupiedDisplay}><TriangleAlert />Error</span>
        </div>
        <p>ELXIE is using a child profile that isn’t linked to this parent account.</p>
        <p>Disconnect to choose another ELXIE, or sign in with the parent account that linked this profile.</p>
        <Button icon={<Bluetooth />} onClick={ble.disconnect}>Disconnect ELXIE</Button>
      </div>
    </main>;
  }

  if (!home) {
    const explorer = homeChild?.robotRegistration === "confirmed" ? { child: homeChild, robotId: childRobotId(displayFamily, homeChild) } : null;
    return <ExplorerContext.Provider value={explorer}>{prompt && <p role="status">{prompt}</p>}{children(null)}</ExplorerContext.Provider>;
  }

  const switchMessage = connected && activeChild && ble.companionSwitch > dismissedSwitch
    ? `ELXIE switched to ${activeChild.name}.` : null;
  const dismissSwitch = () => setDismissedSwitch(ble.companionSwitch);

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
    </div>)}
    {homeChild?.robotRegistration === "confirmed"
      ? <MissionProgress robotId={homeChild.profileLink?.robotId ?? displayFamily.robotId} profileId={homeChild.robotProfileId} />
      : !ble.testRobot && <p role="status">{ble.missionStatus}</p>}
  </>;

  if (fixture) {
    return children(<ProfileHome family={displayFamily} selectedId={homeChild?.childId ?? null} />, messages);
  }

  const back = currentStep === "connect" ? (existing ? "profiles" : "intro")
    : currentStep === "add" ? "profiles" : null;
  const progress = ["intro", "connect", "add"].indexOf(currentStep);
  const face = currentStep === "connect" ? (connected ? "excited" : connecting ? "thinking" : error ? "confused" : "curious")
    : "curious";
  let content: ReactNode;
  switch (currentStep) {
    case "loading":
      content = error ? <>
        <Button onClick={() => { setError(""); setAttempt(attempt + 1); }}>Try again</Button>
        {rosterLoading
          ? <Button variant="outline" onClick={ble.disconnect}>Disconnect</Button>
          : <Button variant="outline" onClick={() => go("home")}>Continue without a profile</Button>}
      </> : <p role="status">Loading profiles…</p>;
      break;
    case "intro":
      content = <>
        <ol className={styles.steps}>
          <li>Connect the ELXIE you’re setting up.</li>
          <li>Add your child, then put their player card (Owl or Turtle) in ELXIE’s card slot to link it.</li>
          <li>To switch children, put the other child’s player card in ELXIE’s card slot.</li>
        </ol>
        <Button onClick={() => go("connect")}>Let’s start</Button>
      </>;
      break;
    case "connect":
      content = connected ? <>
        <h2 className="elxie-section-title">Connected to {ble.deviceName}</h2>
        {prompt && <p role="status">{prompt}</p>}
        <Button disabled={busy} onClick={() => go(selectionKind === "none" && canLink ? "add" : "home")}>Continue</Button>
        <Button disabled={busy} variant="outline" onClick={ble.disconnect}>Disconnect</Button>
      </> : <>
        <p role="status">{connecting ? "Choose ELXIE in the Bluetooth window and wait for the connection."
          : "Turn on Bluetooth and keep your robot nearby. Choose ELXIE when your browser asks."}</p>
        <Button disabled={connecting} icon={<Bluetooth />} onClick={connect}>
          {connecting ? "Connecting…" : error ? "Try again" : "Find ELXIE"}
        </Button>
        <Button disabled={connecting} variant="outline" onClick={() => go("home")}>Connect later</Button>
      </>;
      break;
    case "add": {
      content = <form className={`elxie-stack ${styles.profileForm}`} onSubmit={event => { event.preventDefault(); void save(); }}>
        {linkable.length > 0 && <label>Child to link
          <select disabled={busy} value={childToLink?.childId ?? NEW_CHILD} onChange={event => {
            setLinkChild(event.target.value);
            setDetected(null);
            setError("");
            setLinkStatus("");
          }}>
            {canCreate && <option value={NEW_CHILD}>New child</option>}
            {linkable.map(child => <option key={child.childId} value={child.childId}>
              {child.name}
            </option>)}
          </select>
        </label>}
        {!childToLink && canCreate && <label>Child’s name or nickname
          <input disabled={busy} required maxLength={14} autoComplete="off" placeholder="Enter a name" value={name} onChange={event => setName(event.target.value)} />
        </label>}
        {childToLink && <>
          <p>Put this child’s player card (Owl or Turtle) in ELXIE’s card slot, then detect it. Leave the card in until the link is saved.</p>
          {childToLink.robotRegistration === "pending" && childToLink.profileLink && <Button type="button" variant="outline"
            disabled={busy || !canLink} onClick={() => linkExisting(childToLink)}>Retry confirmation</Button>}
          {waitingCard ? <>
            <p role="status">Waiting for a card… Put a player card in ELXIE’s card slot.</p>
            <Button type="button" variant="outline" onClick={cancelDetect}>Cancel</Button>
          </> : <Button type="button" disabled={busy || !canLink} onClick={detectCard}>
            {detected ? "Detect card again" : "Detect card"}
          </Button>}
          {detected && <p role="status">Card read: {cardLabel(detected.cardId)}. Not saved yet.</p>}
        </>}
        {!ble.profileLinkSupported && <p role="status">This firmware does not advertise profile.link. Update ELXIE’s firmware.</p>}
        {!childToLink && !canCreate && <p>This ELXIE already has two profiles.</p>}
        {(childToLink || canCreate) && <Button className={styles.saveProfile} type="submit"
          disabled={busy || !canLink || (childToLink ? detected?.robotId !== robotId : !name.trim())}>
          {childToLink ? "Link card" : "Create profile"}</Button>}
      </form>;
      break;
    }
    case "profiles":
      return <ProfilePicker profiles={family.children} onBack={() => go("home")}
        onPick={id => { onSelect(id); go("home"); }}
        onAdd={canLink && (canCreate || linkable.length > 0) ? () => addChild() : undefined}
        addLabel={canCreate ? "Add or link a child" : "Link a child"}
        onConnect={!connected ? () => go("connect") : undefined} />;
    case "home":
      return children(<>
        {error && <p role="alert">{error}</p>}
        <ProfileHome family={family}
          selectedId={homeChild?.childId ?? null} onSwitch={() => { if (!busy) go("profiles"); }} />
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
