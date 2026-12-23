"use client";

import { useBleBattery, useBleConnection } from "@/context/BleContext";
import styles from "./BatteryIndicators.module.css";

function BatteryIndicator({ label, reading }: { label: string; reading: number | null }) {
  const value = reading !== null && Number.isFinite(reading)
    ? Math.round(Math.max(0, Math.min(100, reading)))
    : null;
  const low = value !== null && value < 20;
  return (
    <div className={styles.indicator} data-low={low || undefined} data-unknown={value === null || undefined}>
      <span className={styles.gauge} aria-hidden="true">
        <span style={{ width: `${value ?? 0}%` }} />
      </span>
      <span>{label}<span className="sr-only"> battery</span></span>
      <strong>
        {value === null ? <><span aria-hidden="true">—</span><span className="sr-only">Unavailable</span></> : `${value}%`}
        {low && <span className="sr-only"> Low</span>}
      </strong>
    </div>
  );
}

export default function BatteryIndicators({ compact = false }: { compact?: boolean }) {
  const { status } = useBleConnection();
  const { robot, remote } = useBleBattery();
  const connected = status === "connected";
  return (
    <div className={compact ? styles.compact : styles.pair} role="group" aria-label="Battery levels">
      <BatteryIndicator label="Robot" reading={connected ? robot : null} />
      <BatteryIndicator label="Remote" reading={connected ? remote : null} />
    </div>
  );
}
