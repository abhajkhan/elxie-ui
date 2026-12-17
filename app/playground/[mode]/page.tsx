import { redirect } from "next/navigation";
import { ChapterPreview, MissionPreview } from "@/components/adventure/Preview";
import { findPreview } from "@/data/adventures";

export default async function PreviewPage({ params }: { params: Promise<{ mode: string }> }) {
  const { mode } = await params;
  const preview = findPreview(mode);
  if (!preview) redirect("/playground");
  return <main className="elxie-page"><div className="elxie-content">
    {preview.mission
      ? <MissionPreview chapter={preview.chapter} mission={preview.mission} />
      : <ChapterPreview chapter={preview.chapter} />}
  </div></main>;
}
