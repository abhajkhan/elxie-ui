import { notFound } from "next/navigation";
import { RuleMission } from "@/components/missions/RuleMission";
import { findPreview } from "@/data/adventures";
import { isRuleMission } from "@/lib/domain/rules";

export default async function RulesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const preview = findPreview(id);
  if (!preview?.mission || !isRuleMission(id)) notFound();
  return <RuleMission mission={preview.mission} />;
}
