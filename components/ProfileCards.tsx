import Image from "next/image";
import { ArrowLeft, Plus } from "lucide-react";
import { cards, type Card, type Child } from "@/lib/family";
import { IconButton } from "./ui/primitives";
import styles from "./FamilySetup.module.css";

export function Animal({ card }: { card: Card }) {
  return <span className={styles.animal} data-card={card}>
    <Image src={`/brand/${cards[card].toLowerCase()}.svg`} width={70} height={70} alt="" unoptimized />
  </span>;
}

export function CardChoice({ profiles, value, onChange }: {
  profiles: Child[];
  value: Card;
  onChange: (card: Card) => void;
}) {
  return <fieldset>
    <legend>Which profile card is theirs?</legend>
    <div className={styles.grid}>
      {(["A", "B"] as const).map(card => {
        const owner = profiles.find(profile => profile.card === card);
        return <button type="button" key={card} className={styles.choice}
          disabled={!!owner} aria-pressed={value === card} onClick={() => onChange(card)}>
          <Animal card={card} />
          <strong>{cards[card]} card</strong>
          <small>{owner ? `Used by ${owner.name}` : `Card ${card}`}</small>
        </button>;
      })}
    </div>
  </fieldset>;
}

export function ProfilePicker({ profiles, onPick, onAdd, onBack }: {
  profiles: Child[];
  onPick: (id: string) => void;
  onAdd: () => void;
  onBack: () => void;
}) {
  return <main className={`elxie-theme elxie-screen ${styles.picker}`}>
    <IconButton label="Back to Home" variant="ghost" icon={<ArrowLeft />} onClick={onBack} />
    <div className={styles.players}>
      <h1>Who’s playing?</h1>
      <div className={styles.grid}>
        {profiles.map(child => <button type="button" key={child.childId} className={styles.player}
          onClick={() => onPick(child.childId)}>
          <span className={styles.portrait}>
            <Image src={`/brand/profiles/${cards[child.card].toLowerCase()}.svg`}
              width={160} height={160} alt="" unoptimized loading="eager" />
          </span>
          <strong>{child.name}</strong>
          <small>{cards[child.card]} · Card {child.card}</small>
        </button>)}
        {profiles.length === 1 && <button type="button" className={styles.player} onClick={onAdd}>
          <span className={styles.portrait}><Plus aria-hidden="true" /></span>
          <strong>Add a child</strong>
          <small>Grown-ups</small>
        </button>}
      </div>
    </div>
    <p>To switch players on ELXIE, insert the matching profile card.</p>
  </main>;
}
