"use client";

import { Plus, Users } from "lucide-react";
import { cardLabel, cards, type Family } from "@/lib/domain/family";
import { Animal } from "@/features/auth-family/ProfileCards";
import { SettingsLock } from "./SettingsAccess";
import { Button, IconButton } from "./ui/primitives";
import styles from "@/features/auth-family/FamilySetup.module.css";
import MissionProgress from "./MissionProgress";

type Props = {
  family: Family;
  selectedId: string | null;
  onSwitch?: () => void;
  onAdd?: () => void;
};

export default function ProfileHome({ family, selectedId, onSwitch, onAdd }: Props) {
  const child = family.children.find(item => item.childId === selectedId);
  if (!child) return <section className="elxie-stack" aria-label="Child profile">
    <p>No child selected.</p>
    {onSwitch && <Button variant="outline" onClick={onSwitch}>View family profiles</Button>}
    <SettingsLock />
  </section>;
  const cardName = child.robotRegistration === "confirmed" && child.profileLink ? cardLabel(child.profileLink.cardId) : cards[child.card];

  return <section className="elxie-stack" aria-label="Child profile">
    <div className={styles.explorer}>
      <Animal card={child.card} />
      <div className="min-w-0">
        <span className="elxie-caption">Explorer · {cardName}</span>
        <h1 className="elxie-section-title">{child.name}</h1>
      </div>
      {onSwitch && <IconButton label="Switch profiles" title="Switch profiles" icon={<Users />} onClick={onSwitch} />}
      <SettingsLock />
    </div>
    {onAdd && <Button variant="outline" icon={<Plus />} onClick={onAdd}>Add or link a child</Button>}
    {child.robotRegistration === "confirmed" && <MissionProgress robotId={child.profileLink?.robotId ?? family.robotId} profileId={child.robotProfileId} />}
  </section>;
}
