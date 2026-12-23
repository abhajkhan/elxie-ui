import Image from "next/image";
import { ArrowLeft, Check, Plus } from "lucide-react";
import { cardLabel, cards, displayCard, type Card, type Child } from "@/lib/domain/family";
import { Button, IconButton } from "@/components/ui/primitives";
import styles from "./FamilySetup.module.css";

// Shown while a child's card is not linked yet (null card): ELXIE, not a guessed animal.
const NEUTRAL_PICTURE = "/brand/elxie-curious.svg";

export function Animal({ card }: { card: Card | null }) {
  return <span className={styles.animal} data-card={card ?? undefined}>
    <Image src={card ? `/brand/${cards[card].toLowerCase()}.svg` : NEUTRAL_PICTURE} width={70} height={70} alt="" unoptimized />
  </span>;
}

function Portrait({ card }: { card: Card | null }) {
  return <span className={styles.portrait}>
    <Image src={card ? `/brand/profiles/${cards[card].toLowerCase()}.svg` : NEUTRAL_PICTURE}
      width={160} height={160} alt="" unoptimized loading="eager" />
  </span>;
}

// Avatar only. Siblings may share one; the robot card is chosen when ELXIE links the child.
export function CardChoice({ value, onChange }: {
  value: Card;
  onChange: (card: Card) => void;
}) {
  return <fieldset>
    <legend>Choose an avatar</legend>
    <div className={styles.grid}>
      {(["A", "B"] as const).map(card => {
        return <button type="button" key={card} className={`${styles.player} ${styles.choice}`}
          aria-pressed={value === card} onClick={() => onChange(card)}>
          <Portrait card={card} />
          {value === card && <span className={styles.selected} aria-hidden="true"><Check strokeWidth={4} /></span>}
          <strong>{cards[card]}</strong>
        </button>;
      })}
    </div>
  </fieldset>;
}

export function ProfilePicker({ profiles, onPick, onAdd, addLabel, onBack, onConnect }: {
  profiles: Child[];
  onPick: (id: string) => void;
  onAdd?: () => void;
  addLabel: string;
  onBack: () => void;
  onConnect?: () => void;
}) {
  return <main className={`elxie-theme elxie-screen ${styles.picker}`}>
    <IconButton label="Back to Home" variant="ghost" icon={<ArrowLeft />} onClick={onBack} />
    <div className={styles.players}>
      <h1>Who’s playing?</h1>
      <div className={styles.grid}>
        {profiles.map(child => <button type="button" key={child.childId} className={styles.player}
          onClick={() => onPick(child.childId)}>
          <Portrait card={displayCard(child)} />
          <strong>{child.name}</strong>
          <small>{child.robotRegistration === "confirmed" && child.profileLink ? cardLabel(child.profileLink.cardId) : "Not linked yet"}</small>
        </button>)}
        {onAdd && <button type="button" className={styles.player} onClick={onAdd}>
          <span className={styles.portrait}><Plus aria-hidden="true" /></span>
          <strong>{addLabel}</strong>
          <small>Grown-ups</small>
        </button>}
      </div>
    </div>
    <footer className="elxie-stack justify-items-center">
      <p>To switch children on ELXIE, put the other child’s player card in ELXIE’s card slot.</p>
      {onConnect && <Button variant="outline" onClick={onConnect}>Set up family robot</Button>}
    </footer>
  </main>;
}
