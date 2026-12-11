import Image from "next/image";
import type { CSSProperties } from "react";

/** The product mascot; use semantic icons for controls, not substitute robot illustrations. */
export function ElxieRobot({ size = 96, alt = "", floating = false, className = "", style }: {
  size?: number; alt?: string; floating?: boolean; className?: string; style?: CSSProperties;
}) {
  return <Image src="/brand/elxie-mascot.webp" alt={alt} width={size} height={size} unoptimized
    className={`elxie-robot ${floating ? "elxie-robot-float" : ""} ${className}`} style={style} />;
}
