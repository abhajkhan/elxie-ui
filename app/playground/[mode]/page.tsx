import { redirect } from "next/navigation";
import { ChapterPreview } from "@/components/adventure/ChapterPreview";
import { MissionPreview } from "@/components/adventure/Preview";
import { findPreview } from "@/data/adventures";

export default async function PreviewPage({ params }: { params: Promise<{ mode: string }> }) {
  const { mode } = await params;
  const preview = findPreview(mode);
  if (!preview) redirect("/playground");
  if (!preview.mission) return <ChapterPreview chapter={preview.chapter} />;
  return <MissionPreview chapter={preview.chapter} mission={preview.mission} />;
}
