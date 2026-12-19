"use client";

import { useEffect, useState } from "react";
import { Bluetooth, Plus, Users } from "lucide-react";
import { useBleConnection } from "@/context/BleContext";
import { cards, type Child, type Family } from "@/lib/family";
import { activeChild, hasProfile, type ProfileList, type RobotLink } from "@/lib/robot/RobotLink";
import { Animal } from "./ProfileCards";
import { SettingsLock } from "./SettingsAccess";
import { Button, Card, IconButton } from "./ui/primitives";
import styles from "./FamilySetup.module.css";

type Props = {
  family: Family;
  selectedId: string | null;
  onSwitch: () => void;
  onAdd: () => void;
  onConnect: () => void;
};

export default function ProfileHome({ family, selectedId, onSwitch, onAdd, onConnect }: Props) {
  const ble = useBleConnection();
  const paired = !!family.robotId && ble.deviceInfo?.deviceId === family.robotId;
  const link = paired && ble.isHandshakeComplete ? ble.profileLink : null;
  const child = family.children.find(item => item.childId === selectedId) ?? family.children[0];
  const cardName = cards[child.card];

  return <section className="elxie-stack" aria-label="Child profile">
    <div className={styles.explorer}>
      <Animal card={child.card} />
      <div className="min-w-0">
        <span className="elxie-caption">Explorer · {cardName}</span>
        <h1 className="elxie-section-title">{child.name}</h1>
      </div>
      <IconButton label="Switch profiles" title="Switch profiles" icon={<Users />} onClick={onSwitch} />
      <SettingsLock />
    </div>
    {link ? <CardStatus link={link} child={child} family={family} /> :
      <Card tone="amber" className="elxie-stack">
        <p role="status">{paired && ble.isHandshakeComplete
          ? `Card status unavailable. This ELXIE doesn’t support checking the ${cardName} card.`
          : `Connect your ELXIE to check the ${cardName} card.`}</p>
        {(!paired || !ble.isHandshakeComplete) &&
          <Button variant="outline" icon={<Bluetooth />} onClick={onConnect}>Connect ELXIE</Button>}
      </Card>}
    {family.children.length === 1 && <Button variant="outline" icon={<Plus />} onClick={onAdd}>Add a second child</Button>}
  </section>;
}

function CardStatus({ link, child, family }: { link: RobotLink; child: Child; family: Family }) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ link: RobotLink; attempt: number; profiles: ProfileList | null }>();
  const current = result?.link === link && result.attempt === attempt ? result : undefined;

  useEffect(() => {
    let disposed = false;
    let running = false;
    let queued = false;

    async function refresh() {
      if (disposed) return;
      if (running) {
        queued = true;
        return;
      }

      running = true;
      try {
        const profiles = await link.listProfiles();
        if (!disposed) setResult({ link, attempt, profiles });
      } catch {
        if (!disposed) setResult({ link, attempt, profiles: null });
      } finally {
        running = false;
        if (queued) {
          queued = false;
          void refresh();
        }
      }
    }

    const unsubscribe = link.onProfileChange(refresh);
    void refresh();
    return () => { disposed = true; unsubscribe(); };
  }, [attempt, link]);

  const cardName = cards[child.card];
  if (!current) return <p role="status">Checking the {cardName} card…</p>;
  const state = current.profiles;
  if (!state) return <Card tone="amber" className="elxie-stack">
    <p role="alert">Couldn’t check the {cardName} card.</p>
    <Button variant="outline" onClick={() => setAttempt(value => value + 1)}>Check card again</Button>
  </Card>;

  if (!hasProfile(state, child.card)) return <Card tone="amber" className="elxie-stack">
    <p role="status">{cardName} card link pending. Insert the matching card into ELXIE and check again.</p>
    <Button variant="outline" onClick={() => setAttempt(value => value + 1)}>Check card again</Button>
  </Card>;

  const match = activeChild(family.children, state.activeCardId);
  const robotChild = match && hasProfile(state, match.card) ? match : undefined;
  if (robotChild?.childId === child.childId) return <p role="status">{cardName} card recognized · Active on ELXIE</p>;

  return <Card tone="amber" role="status">
    {robotChild ? `${robotChild.name} is active on ELXIE.` : "ELXIE’s active profile is unknown."}
    {" "}Insert the {cardName} card to play as {child.name}.
  </Card>;
}
