import { Star } from "lucide-react";
export function GameStars({ stars, large = false }: { stars: number; large?: boolean }) {
  return <span className="elxie-game-stars" data-large={large || undefined} role="img" aria-label={stars + " of 3 stars"}>
    {[1, 2, 3].map(n => <Star key={n} size={large ? 34 : 18} data-earned={n <= stars || undefined} aria-hidden="true" />)}
  </span>;
}
