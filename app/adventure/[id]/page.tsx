import { redirect } from "next/navigation";
import { ChapterPreview } from "@/components/adventure/ChapterPreview";
import { GuideMission } from "@/components/adventure/GuideMission";
import { guidePages } from "@/components/adventure/guidePages";
import { MissionPreview } from "@/components/adventure/Preview";
import { findPreview } from "@/data/adventures";

export default async function PreviewPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const preview = findPreview(id);
  if (!preview) redirect("/adventure");
  if (!preview.mission) return <ChapterPreview chapter={preview.chapter} />;
  const page = guidePages[preview.mission.id];
  if (page) return <GuideMission chapter={preview.chapter} mission={preview.mission} page={page} />;
  return <MissionPreview chapter={preview.chapter} mission={preview.mission} />;
}
