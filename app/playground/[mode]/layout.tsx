import { redirect } from "next/navigation";
import { findPreview } from "@/data/adventures";

export default async function PlaygroundLayout({ children, params }: {
  children: React.ReactNode;
  params: Promise<{ mode: string }>;
}) {
  // Old game bookmarks, including training and challenge links, return to the chapter list.
  if (!findPreview((await params).mode)) redirect("/playground");
  return children;
}
