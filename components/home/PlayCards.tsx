"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useBleConnection } from "@/context/BleContext";
import { useRideWithoutRobot } from "@/features/controls/DeveloperSlots";
import styles from "./PlayCards.module.css";

const destinations = [
  { name: "Adventure", description: "Explore the map", href: "/adventure", style: styles.adventure },
  { name: "Programs", description: "Build with blocks", href: "/programs", style: styles.programs },
  { name: "Journal", description: "See your discoveries", href: "/journal", style: styles.journal },
];

export default function PlayCards() {
  const { status, openModal } = useBleConnection();
  const router = useRouter();
  const rideWithoutRobot = useRideWithoutRobot();

  function drive() {
    if (status === "connected" || rideWithoutRobot) router.push("/rc-mode");
    else openModal();
  }

  return <section className={styles.play} aria-labelledby="home-play">
    <h2 id="home-play">Choose your play</h2>
    <div className={styles.grid}>
      <button type="button" className={styles.ride} onClick={drive}>
        <strong>Free ride</strong>
        <span>Drive your robot</span>
      </button>
      {destinations.map(({ name, description, href, style }) =>
        <Link className={style} key={href} href={href}>
          <strong>{name}</strong>
          <span>{description}</span>
        </Link>
      )}
    </div>
  </section>;
}
