import { ChapterCard } from "@/components/adventure/Preview";
import { ButtonLink } from "@/components/ui/primitives";
import { chapters, missionCount } from "@/data/adventures";

export default function Playground() {
  return <main className="elxie-page"><div className="elxie-content elxie-stack">
    <h1 className="elxie-title">Playground</h1>
    <p>Explore {missionCount} mission previews. Choose a chapter to see what you’ll need and how to play.</p>
    {chapters.map(chapter => <ChapterCard key={chapter.number} chapter={chapter} />)}
    <ButtonLink href="/adventure" variant="outline">View adventure map</ButtonLink>
  </div></main>;
}
