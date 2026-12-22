"use client";

import { Users } from "lucide-react";
import { cardLabel, cards, displayCard, type Family } from "@/lib/domain/family";
import { Animal } from "@/features/auth-family/ProfileCards";
import { SettingsLock } from "./SettingsAccess";
import { Button, IconButton } from "./ui/primitives";
import styles from "@/features/auth-family/FamilySetup.module.css";

type Props = {
  family: Family;
  selectedId: string | null;
  onSwitch?: () => void;
};

export default function ProfileHome({ family, selectedId, onSwitch }: Props) {
  const child = family.children.find(item => item.childId === selectedId);
  if (!child) return <section className="elxie-stack" aria-label="Child profile">
    <p>No child selected.</p>
    {onSwitch && <Button variant="outline" onClick={onSwitch}>View family profiles</Button>}
    <SettingsLock />
  </section>;
  const card = displayCard(child);
  const cardName = child.profileLink ? cardLabel(child.profileLink.cardId) : card ? cards[card] : "Card not linked yet";

  return <section className="elxie-stack" aria-label="Child profile">
    <div className={styles.explorer}>
      <Animal card={card} />
      <div className="min-w-0">
        <span className="elxie-caption">Explorer · {cardName}</span>
        <h1 className="elxie-section-title">{child.name}</h1>
      </div>
      {onSwitch && <IconButton label="Switch profiles" title="Switch profiles" icon={<Users />} onClick={onSwitch} />}
      <SettingsLock />
    </div>
  </section>;
}
